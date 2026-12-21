// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Agent 配置读写(2026-12-20 立,对标 Magpie「一个面板管所有 Coding Agent 的模型与网关」)。
 *
 * 支持九家起步:
 *  - claude-code → ~/.claude/settings.json(env.ANTHROPIC_BASE_URL / ANTHROPIC_API_KEY, 顶层 model)
 *  - codex       → ~/.codex/config.toml(model / model_provider + [model_providers.ihui] + [auth])
 *  - gemini-cli  → ~/.gemini/.env(GEMINI_API_KEY / GOOGLE_GEMINI_BASE_URL / GEMINI_MODEL)
 *  - opencode    → ~/.config/opencode/opencode.json(provider.ihui + models.openai 双键)
 *  - qwen-code   → ~/.qwen/.env(OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL,2026-12-20 增,对标 Magpie 多 Agent 适配)
 *  - kimi-cli    → ~/.kimi/config.toml(default_model + [providers.ihui] type=openai_legacy + [models."<model>"],2026-12-20 增)
 *  - crush       → ~/.config/crush/crush.json(providers.ihui type=openai-compat + models.large/small,2026-12-20 增)
 *  - aider       → ~/.aider.conf.yml(openai-api-base / openai-api-key / model=openai/<名>,2026-12-20 增)
 *  - zed         → ~/.config/zed/settings.json(Windows %APPDATA%\Zed\settings.json;language_models.openai_compatible.ihui,2026-12-20 增)
 *  - goose       → ~/.config/goose/config.yaml(Windows %APPDATA%\Block\goose\config\config.yaml;GOOSE_PROVIDER/GOOSE_MODEL/OPENAI_HOST/OPENAI_BASE_PATH,2026-12-20 增)
 *  - cline       → ~/.cline/data/globalState.json + secrets.json(apiProvider=openai / openAiBaseUrl / openAiModelId / openAiApiKey,2026-12-20 增)
 *  - copilot-cli → ~/.copilot/providers.json + settings.json(providers[].name=ihui type=openai wireApi=completions + models[].provider=ihui,2026-12-20 增)
 *  - hermes      → ~/.hermes/config.yaml(Windows %LOCALAPPDATA%\hermes\config.yaml;model.provider=custom/model.base_url/model.default/model.api_mode/cmodel.api_key,2026-12-20 增)
 *  - zcode       → ~/.zcode/v2/provider_config.json(config.providerConfigRules.providerRules[] + defaultModelSelection,2026-12-20 增)
 *  - kimi-code   → ~/.kimi-code/config.toml(KIMI_CODE_HOME;default_model + [providers.ihui] type=openai + [models."ihui/<模型>"],2026-12-20 增)
 *  - codebuddy   → ~/.codebuddy/models.json(models[] + availableModels,2026-12-20 增)
 *  - workbuddy   → ~/.workbuddy/models.json(models[] + availableModels,与 CodeBuddy 同形,2026-12-20 增)
 *  - workbuddy-ai→ ~/.workbuddy-ai/models.json(与 WorkBuddy 同形,2026-12-20 增)
 *  - antigravity-cli → ~/.gemini/antigravity-cli/settings.json(modelProvider=gemini/model,Key 走环境变量,2026-12-20 增)
 *  - command-code→ ~/.commandcode/providers.json(provider.ihui baseURL/apiKey 引用/models/headers,2026-12-20 增)
 *  - droid       → ~/.factory/settings.json(customModels[] + sessionDefaultSettings.model=custom:<模型>,2026-12-20 增)
 *  - pi          → ~/.pi/agent/models.json(providers.ihui baseUrl/apiKey/api/models/headers,2026-12-20 增)
 *  - minimax-code→ ~/.minimax/config.yaml(custom_provider.ihui 深层 YAML 块 + defaultModel,2026-12-20 增)
 *  - deepseek-harness → ~/.dsh/settings.yaml(agent-default-model + llm-pi-ai.providers.ihui 深层块,Key 走 IHUI_API_KEY,2026-12-20 增)
 *  - qoder / qoder-cn → ~/.qoder|~/.qoder-cn/settings.json(modelConfigs.customModels[] + model.name,2026-12-20 增)
 *  - continue    → ~/.continue/config.yaml(models[] 列表项,按 name:'IHUI' 定位替换/追加,2026-12-20 增)
 *  - grok-build  → ~/.grok/config.toml([model.ihui] + [models].default,2026-12-20 增)
 *  - vscode-chat / vscode-insiders / vscodium-chat → User/chatLanguageModels.json(数组,IHUI 组 + models[],2026-12-20 增)
 *  - mistral-vibe → ~/.vibe/config.toml([[providers]] name=ihui + [[models]] provider=ihui + active_model,Key 走 IHUI_API_KEY,2026-12-20 增)
 *
 * 原则(与 Magpie 同款):
 *  - 手术式编辑:只动目标键,注释/缩进/键序/空行一律保留;
 *  - 写前备份:原文件存在时先备份到 <home>/.ihui-relay/backups/;
 *  - 原子写:同目录临时文件 + rename;失败不留半截文件;
 *  - 凭据不回显:任何输出只给掩码。
 */
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { homedir } from 'node:os'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { deleteJsonPath, getJsonPath, setJsonPath } from './surgical-json.mjs'
import {
  deleteTomlKey,
  getTomlRaw,
  getTomlValue,
  setTomlRaw,
  setTomlValue,
} from './surgical-toml.mjs'
import { deleteEnvValue, parseEnvFile, setEnvValue } from './surgical-env.mjs'
import {
  deleteYamlScalar,
  getYamlMappingScalar,
  getYamlPathScalar,
  getYamlScalar,
  setYamlMappingScalar,
  setYamlScalar,
  upsertYamlBlock,
} from './surgical-yaml.mjs'

export const AGENT_IDS = [
  'claude-code',
  'codex',
  'gemini-cli',
  'opencode',
  'qwen-code',
  'kimi-cli',
  'crush',
  'aider',
  'zed',
  'goose',
  'cline',
  'copilot-cli',
  'hermes',
  'zcode',
  'kimi-code',
  'codebuddy',
  'workbuddy',
  'workbuddy-ai',
  'antigravity-cli',
  'command-code',
  'droid',
  'pi',
  'minimax-code',
  'deepseek-harness',
  'qoder',
  'qoder-cn',
  'continue',
  'grok-build',
  'vscode-chat',
  'vscode-insiders',
  'vscodium-chat',
  'mistral-vibe',
  'openclaw',
  'mimocode',
  'deveco',
  'cursor-cli',
  'stepcode',
  'mothx',
  'penguin-harness',
  'omo',
  'prime-agent',
  'mu',
  'feynman',
  'jcode',
  'kigi',
  'bub',
  'oi',
  'fx',
  'omp',
  'nanobot',
  'paimon',
  'empryo',
  'zoo-code',
  'muse',
  'ante',
  'atomcode',
  'craft-agents',
  'openbot',
  'morph',
  'openpencil',
  'astrbot',
  'snow',
  'grok-app',
  'miniq',
  'cc-haha',
  'copilot-jetbrains',
  'reasonix',
  'tuanjie-cowork',
  'nextai-translator',
  'juggler',
  'open-code-review',
  'qwenpaw',
  'raycast',
  'openhanako',
  'liveagent',
  'deeptutor',
  't3-code',
  'openmausbot',
  'air',
  'air-ide',
  'cline-cli',
  'pencil',
  'paseo',
  'kiro-crew',
  'openchamber',
  'wox',
  'copilot-app',
  'orca',
  'agy',
  'infinitary',
  'cherrystudio',
  'aionui',
  'cindy',
  'lody',
  'newmax',
  'devin',
  'obsidian',
  'claude-science',
  'dim',
  'cursor-local',
  'pi-desktop',
  'claude-desktop',
  'alma',
  'nowledgemem',
  'kun',
  'avibe',
  'dsh-desktop',
  'dsbot',
  'aside',
  'shelley',
  'popagent',
  'tinycast',
]

export const AGENT_LABELS = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  'gemini-cli': 'Gemini CLI',
  opencode: 'OpenCode',
  'qwen-code': 'Qwen Code',
  'kimi-cli': 'Kimi CLI',
  crush: 'Crush',
  aider: 'Aider',
  zed: 'Zed',
  goose: 'Goose',
  cline: 'Cline',
  'copilot-cli': 'Copilot CLI',
  hermes: 'Hermes Agent',
  zcode: 'ZCode',
  'kimi-code': 'Kimi Code',
  codebuddy: 'CodeBuddy',
  workbuddy: 'WorkBuddy',
  'workbuddy-ai': 'WorkBuddy AI',
  'antigravity-cli': 'Antigravity CLI',
  'command-code': 'Command Code',
  droid: 'Droid',
  pi: 'Pi',
  'minimax-code': 'MiniMax Code',
  'deepseek-harness': 'DeepSeek Harness',
  qoder: 'Qoder',
  'qoder-cn': 'Qoder CN',
  continue: 'Continue',
  'grok-build': 'Grok Build CLI',
  'vscode-chat': 'VS Code Chat',
  'vscode-insiders': 'VS Code Insiders',
  'vscodium-chat': 'VSCodium Chat',
  'mistral-vibe': 'Mistral Vibe',
  openclaw: 'OpenClaw',
  mimocode: 'MiMo Code',
  deveco: 'DevEco Code',
  'cursor-cli': 'Cursor CLI',
  stepcode: 'StepCode',
  mothx: 'MothX',
  'penguin-harness': 'PenguinHarness',
  omo: 'OmO',
  'prime-agent': 'Prime Agent',
  mu: 'mu',
  feynman: 'Feynman',
  jcode: 'jcode',
  kigi: 'Kigi',
  bub: 'Bub',
  oi: 'oi',
  fx: 'fx',
  omp: 'omp (oh-my-pi)',
  nanobot: 'nanobot',
  paimon: 'Paimon',
  empryo: 'Empryo',
  'zoo-code': 'Zoo Code',
  muse: 'Muse Code',
  ante: 'Ante',
  atomcode: 'AtomCode',
  'craft-agents': 'Craft Agents',
  openbot: 'OpenBot',
  morph: 'Mister Morph',
  openpencil: 'OpenPencil',
  astrbot: 'AstrBot',
  snow: 'Snow CLI',
  'grok-app': 'Grok App',
  miniq: 'miniQ',
  'cc-haha': 'cc-haha',
  'copilot-jetbrains': 'Copilot (JetBrains)',
  reasonix: 'Reasonix Studio',
  'tuanjie-cowork': 'Tuanjie Cowork',
  'nextai-translator': 'NextAI Translator',
  juggler: 'Juggler',
  'open-code-review': 'Open Code Review',
  qwenpaw: 'QwenPaw',
  raycast: 'Raycast',
  openhanako: 'OpenHanako',
  liveagent: 'LiveAgent',
  deeptutor: 'DeepTutor',
  't3-code': 'T3 Code',
  openmausbot: 'OpenMausBot',
  air: 'JetBrains Air',
  'air-ide': 'Air (JetBrains IDEs)',
  'cline-cli': 'Cline (CLI)',
  pencil: 'Pencil',
  paseo: 'Paseo',
  'kiro-crew': 'Kiro Crew',
  openchamber: 'OpenChamber',
  wox: 'Wox',
  'copilot-app': 'GitHub Copilot App',
  orca: 'Orca',
  agy: 'Antigravity CLI (agy)',
  infinitary: 'Infinitary',
  cherrystudio: 'Cherry Studio',
  aionui: 'AionUi',
  cindy: 'Cindy',
  lody: 'Lody',
  newmax: 'NewMax',
  devin: 'Devin',
  obsidian: 'Obsidian (Copilot)',
  'claude-science': 'Claude Science',
  dim: 'Dim',
  'cursor-local': 'Cursor Private Inference',
  'pi-desktop': 'PI-Desktop',
  'claude-desktop': 'Claude Desktop',
  alma: 'Alma',
  nowledgemem: 'Nowledge Mem',
  kun: 'Kun',
  avibe: 'Avibe',
  'dsh-desktop': 'DSH Desktop',
  dsbot: 'DS Bot',
  aside: 'Aside',
  shelley: 'Shelley',
  popagent: 'PopAgent',
  tinycast: 'Tinycast',
}

const LAUNCH_ONLY_AGENT_IDS = new Set(['claude-science', 'dim', 'cursor-local'])

function buildAgentLaunchCommand(agentId, { gatewayBaseUrl, apiKey, model }) {
  const root = stripTrailingSlash(gatewayBaseUrl || '')
  const v1 = `${root}/v1`
  const win = process.platform === 'win32'
  const set = (name, value) =>
    win ? `$env:${name}="${value}"` : `${name}=${JSON.stringify(value)}`
  if (agentId === 'claude-science') {
    if (!root || !apiKey) return null
    return win
      ? `${set('ANTHROPIC_BASE_URL', root)}; ${set('ANTHROPIC_AUTH_TOKEN', apiKey)}; claude-science`
      : `${set('ANTHROPIC_BASE_URL', root)} ${set('ANTHROPIC_AUTH_TOKEN', apiKey)} claude-science`
  }
  if (agentId === 'dim') {
    if (!v1 || !apiKey || !model) return null
    const vars = [
      set('DIM_BASE_URL', v1),
      set('DIM_API_FORMAT', 'openai-compatible'),
      set('DIM_API_KEY', apiKey),
      set('DIM_MODEL', model),
    ]
    return win ? `${vars.join('; ')}; dima` : `${vars.join(' ')} dima`
  }
  if (agentId === 'cursor-local') {
    if (!v1 || !apiKey) return null
    return win
      ? `${set('CURSOR_LOCAL_AGENT_BASE_URL', v1)}; ${set('CURSOR_LOCAL_AGENT_API_KEY', apiKey)}; cursor-agent`
      : `${set('CURSOR_LOCAL_AGENT_BASE_URL', v1)} ${set('CURSOR_LOCAL_AGENT_API_KEY', apiKey)} cursor-agent`
  }
  return null
}

const FAST_HEADER_NAME = 'X-IHUI-Fast-Mode'
const FAST_HEADER_LINE = `${FAST_HEADER_NAME}: 1`

/** Claude Code 分级模型(2026-12-20,对标 Magpie「Claude opus/sonnet/haiku 分级模型」)。 */
export const CLAUDE_TIER_MODEL_ENV = {
  opus: 'ANTHROPIC_DEFAULT_OPUS_MODEL',
  sonnet: 'ANTHROPIC_DEFAULT_SONNET_MODEL',
  haiku: 'ANTHROPIC_DEFAULT_HAIKU_MODEL',
}
export const CLAUDE_TIER_KEYS = ['opus', 'sonnet', 'haiku']

/** 只保留明确定义了的 opus/sonnet/haiku(空串表示清空该键),一个都没给返回 undefined。 */
export function normalizeClaudeTiers(input) {
  if (!input || typeof input !== 'object') return undefined
  const out = {}
  for (const key of CLAUDE_TIER_KEYS) {
    if (typeof input[key] === 'string') out[key] = input[key].trim()
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function emptyTiers() {
  return { opus: null, sonnet: null, haiku: null }
}

function readClaudeTiers(envObj) {
  const tiers = emptyTiers()
  for (const key of CLAUDE_TIER_KEYS) {
    const v = envObj?.[CLAUDE_TIER_MODEL_ENV[key]]
    tiers[key] = typeof v === 'string' && v.trim() ? v : null
  }
  return tiers
}

export function isAgentId(id) {
  return AGENT_IDS.includes(id)
}

export function resolveAgentHome(env = process.env) {
  return env.IHUI_AGENT_CONFIG_HOME || env.HOME || env.USERPROFILE || homedir()
}

function qwenConfigDir({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  return env.QWEN_CONFIG_DIR || env.QWEN_HOME || join(base, '.qwen')
}

function qwenCliMajorVersion(env = process.env) {
  let text = typeof env.IHUI_QWEN_CLI_VERSION === 'string' ? env.IHUI_QWEN_CLI_VERSION.trim() : ''
  if (!text) {
    const bin =
      typeof env.IHUI_QWEN_BIN === 'string' && env.IHUI_QWEN_BIN.trim()
        ? env.IHUI_QWEN_BIN.trim()
        : 'qwen'
    try {
      const result = spawnSync(bin, ['--version'], {
        encoding: 'utf8',
        timeout: 1500,
        windowsHide: true,
      })
      if (!result.error && result.status === 0)
        text = String(result.stdout || result.stderr || '').trim()
    } catch {
      text = ''
    }
  }
  const match = text.match(/(\d+)\./)
  return match ? Number(match[1]) : null
}

function qwenSettingsHasProviders({ home, env = process.env } = {}) {
  const settingsPath = join(qwenConfigDir({ home, env }), 'settings.json')
  if (!existsSync(settingsPath)) return false
  try {
    const obj = JSON.parse(readFileSync(settingsPath, 'utf8'))
    return Boolean(
      obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      obj.providers &&
      typeof obj.providers === 'object' &&
      !Array.isArray(obj.providers),
    )
  } catch {
    return false
  }
}

function qwenIsV1({ home, env = process.env } = {}) {
  const major = qwenCliMajorVersion(env)
  if (major !== null) return major >= 1
  return qwenSettingsHasProviders({ home, env })
}

export function resolveConfigPath(agentId, { home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  if (agentId === 'claude-code') {
    const dir = env.CLAUDE_CONFIG_DIR || join(base, '.claude')
    return join(dir, 'settings.json')
  }
  if (agentId === 'codex') {
    const dir = env.CODEX_HOME || join(base, '.codex')
    return join(dir, 'config.toml')
  }
  if (agentId === 'gemini-cli') {
    const dir = env.GEMINI_CONFIG_DIR || join(base, '.gemini')
    return join(dir, '.env')
  }
  if (agentId === 'opencode') {
    const dir = env.OPENCODE_CONFIG_DIR || join(base, '.config', 'opencode')
    return join(dir, 'opencode.json')
  }
  if (agentId === 'qwen-code') {
    const dir = qwenConfigDir({ home: base, env })
    if (qwenIsV1({ home: base, env })) return join(dir, 'settings.json')
    const settingsPath = join(dir, 'settings.json')
    return existsSync(settingsPath) ? settingsPath : join(dir, '.env')
  }
  if (agentId === 'kimi-cli') {
    const dir = env.KIMI_CONFIG_DIR || join(base, '.kimi')
    return join(dir, 'config.toml')
  }
  if (agentId === 'crush') {
    // 官方文档:全局配置在 ~/.config/crush/crush.json(Windows 同为 %USERPROFILE%\.config\crush\crush.json)。
    // 刻意不读环境里的 XDG_CONFIG_HOME:resolveConfigPath 的 home 参数优先,否则测试/多 home 隔离会被全局 XDG 变量击穿。
    const dir = env.CRUSH_CONFIG_DIR || join(base, '.config', 'crush')
    return join(dir, 'crush.json')
  }
  if (agentId === 'aider') {
    const dir = env.AIDER_CONFIG_DIR || base
    return join(dir, '.aider.conf.yml')
  }
  if (agentId === 'zed') {
    // Zed 官方文档:Linux/macOS 在 ~/.config/zed/settings.json,Windows 在 %APPDATA%\Zed\settings.json。
    // 测试或自定义 home 时以传入的 home 为准,避免写到真实用户目录。
    if (env.ZED_CONFIG_DIR) return join(env.ZED_CONFIG_DIR, 'settings.json')
    // 显式指定了 IHUI_AGENT_CONFIG_HOME / 自定义 home 时不回落真实 %APPDATA%,避免测试或沙箱写到宿主目录。
    if (
      process.platform === 'win32' &&
      env.APPDATA &&
      !env.IHUI_AGENT_CONFIG_HOME &&
      base === resolveAgentHome(env)
    ) {
      return join(env.APPDATA, 'Zed', 'settings.json')
    }
    return join(base, '.config', 'zed', 'settings.json')
  }
  if (agentId === 'goose') {
    // Goose 官方配置位置:Linux ~/.config/goose/config.yaml;Windows %APPDATA%\Block\goose\config\config.yaml;
    // macOS ~/Library/Application Support/Block/goose/config/config.yaml。显式 home / IHUI_AGENT_CONFIG_HOME 时不回落宿主目录。
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (env.GOOSE_CONFIG_DIR) return join(env.GOOSE_CONFIG_DIR, 'config.yaml')
    if (!isolated && process.platform === 'win32' && env.APPDATA) {
      return join(env.APPDATA, 'Block', 'goose', 'config', 'config.yaml')
    }
    if (!isolated && process.platform === 'darwin') {
      return join(base, 'Library', 'Application Support', 'Block', 'goose', 'config', 'config.yaml')
    }
    return join(base, '.config', 'goose', 'config.yaml')
  }
  if (agentId === 'cline') {
    // Cline CLI 与 VS Code 扩展共用 ~/.cline/data:globalState.json 放 provider/baseUrl/model,secrets.json 放 API Key。
    return join(env.CLINE_DATA_DIR || join(base, '.cline', 'data'), 'globalState.json')
  }
  if (agentId === 'copilot-cli') {
    // Copilot CLI BYOK:providers.json 声明 provider 与模型,settings.json 里写默认模型 ihui/<模型>。
    return join(env.COPILOTHOME || join(base, '.copilot'), 'providers.json')
  }
  if (agentId === 'hermes') {
    // Hermes Agent:macOS/Linux/WSL2 ~/.hermes/config.yaml;Windows %LOCALAPPDATA%\hermes\config.yaml。
    if (env.HERMES_CONFIG_DIR) return join(env.HERMES_CONFIG_DIR, 'config.yaml')
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (!isolated && process.platform === 'win32' && env.LOCALAPPDATA) {
      return join(env.LOCALAPPDATA, 'hermes', 'config.yaml')
    }
    return join(base, '.hermes', 'config.yaml')
  }
  if (agentId === 'zcode') {
    return join(env.ZCODE_CONFIG_DIR || join(base, '.zcode', 'v2'), 'provider_config.json')
  }
  if (agentId === 'kimi-code') {
    return join(env.KIMI_CODE_HOME || join(base, '.kimi-code'), 'config.toml')
  }
  if (agentId === 'codebuddy') {
    return join(env.CODEBUDDY_HOME || join(base, '.codebuddy'), 'models.json')
  }
  if (agentId === 'workbuddy') {
    return join(env.WORKBUDDY_HOME || join(base, '.workbuddy'), 'models.json')
  }
  if (agentId === 'workbuddy-ai') {
    return join(env.WORKBUDDY_AI_HOME || join(base, '.workbuddy-ai'), 'models.json')
  }
  if (agentId === 'antigravity-cli') {
    return join(
      env.ANTIGRAVITY_CONFIG_DIR || join(base, '.gemini', 'antigravity-cli'),
      'settings.json',
    )
  }
  if (agentId === 'command-code') {
    return join(env.COMMANDCODE_HOME || join(base, '.commandcode'), 'providers.json')
  }
  if (agentId === 'droid') {
    return join(env.FACTORY_CONFIG_DIR || join(base, '.factory'), 'settings.json')
  }
  if (agentId === 'pi') {
    return join(env.PI_CODING_AGENT_DIR || join(base, '.pi', 'agent'), 'models.json')
  }
  if (agentId === 'minimax-code') {
    return join(env.MINIMAX_DATA_DIR || env.MAVIS_DATA_DIR || join(base, '.minimax'), 'config.yaml')
  }
  if (agentId === 'deepseek-harness') {
    return join(env.DSH_HOME || join(base, '.dsh'), 'settings.yaml')
  }
  if (agentId === 'qoder') {
    return join(env.QODER_CONFIG_DIR || join(base, '.qoder'), 'settings.json')
  }
  if (agentId === 'qoder-cn') {
    return join(env.QODERCN_CONFIG_DIR || join(base, '.qoder-cn'), 'settings.json')
  }
  if (agentId === 'continue') {
    return join(env.CONTINUE_GLOBAL_DIR || join(base, '.continue'), 'config.yaml')
  }
  if (agentId === 'grok-build') {
    return join(env.GROK_HOME || join(base, '.grok'), 'config.toml')
  }
  if (agentId === 'mistral-vibe') {
    return join(env.VIBE_HOME || join(base, '.vibe'), 'config.toml')
  }
  if (agentId === 'vscode-chat' || agentId === 'vscode-insiders' || agentId === 'vscodium-chat') {
    const productDir =
      agentId === 'vscode-chat'
        ? 'Code'
        : agentId === 'vscode-insiders'
          ? 'Code - Insiders'
          : 'VSCodium'
    const override =
      agentId === 'vscode-chat'
        ? env.VSCODE_USER_DIR
        : agentId === 'vscode-insiders'
          ? env.VSCODE_INSIDERS_USER_DIR
          : env.VSCODIUM_USER_DIR
    if (override) return join(override, 'chatLanguageModels.json')
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (!isolated && process.platform === 'win32' && env.APPDATA) {
      return join(env.APPDATA, productDir, 'User', 'chatLanguageModels.json')
    }
    if (!isolated && process.platform === 'darwin') {
      return join(
        base,
        'Library',
        'Application Support',
        productDir,
        'User',
        'chatLanguageModels.json',
      )
    }
    return join(base, '.config', productDir, 'User', 'chatLanguageModels.json')
  }
  if (agentId === 'openclaw') {
    // OpenClaw:~/.openclaw/openclaw.json;支持 OPENCLAW_CONFIG_PATH / OPENCLAW_STATE_DIR / OPENCLAW_PROFILE。
    if (env.OPENCLAW_CONFIG_PATH) return env.OPENCLAW_CONFIG_PATH
    const dir =
      env.OPENCLAW_STATE_DIR ||
      (env.OPENCLAW_PROFILE
        ? join(base, `.openclaw-${env.OPENCLAW_PROFILE}`)
        : join(base, '.openclaw'))
    return join(dir, 'openclaw.json')
  }
  if (agentId === 'mimocode') {
    return join(env.MIMOCODE_CONFIG_DIR || join(base, '.config', 'mimocode'), 'mimocode.json')
  }
  if (agentId === 'deveco') {
    return join(env.DEVECO_CONFIG_DIR || join(base, '.config', 'deveco'), 'deveco.json')
  }
  if (agentId === 'cursor-cli') {
    return join(env.CURSOR_CONFIG_DIR || join(base, '.cursor'), 'cli-config.json')
  }
  if (agentId === 'mothx') {
    if (env.MOTHX_DIR) return join(env.MOTHX_DIR, 'settings.json')
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (!isolated && process.platform === 'win32' && env.APPDATA)
      return join(env.APPDATA, 'mothx', 'settings.json')
    return join(base, '.mothx', 'settings.json')
  }
  if (agentId === 'penguin-harness') {
    const root = env.PENGUIN_HOME || join(base, '.penguin', 'data')
    const project = env.PENGUIN_PROJECT_ID || 'default_project'
    return join(root, project, '.project_config.toml')
  }
  if (agentId === 'jcode') {
    return join(env.JCODE_HOME || join(base, '.jcode'), 'config.toml')
  }
  if (agentId === 'kigi') {
    return join(env.KIGI_SHARE_DIR || join(base, '.kigi'), 'config.toml')
  }
  if (agentId === 'bub') {
    return join(env.BUB_HOME || join(base, '.bub'), 'config.yml')
  }
  if (agentId === 'oi') {
    return join(base, '.config', 'oi', 'config.json')
  }
  if (agentId === 'fx') {
    return join(base, '.fx', 'settings.json')
  }
  if (agentId === 'omp') {
    return resolveOmpPaths({ home: base, env }).config
  }
  if (agentId === 'nanobot') {
    return join(base, '.nanobot', 'config.json')
  }
  if (agentId === 'paimon') {
    const dir =
      env.PAIMON_CONFIG_HOME && isAbsolute(env.PAIMON_CONFIG_HOME)
        ? env.PAIMON_CONFIG_HOME
        : join(base, '.config', 'paimon')
    return join(dir, 'config.json')
  }
  if (agentId === 'empryo') {
    return join(base, '.empryo', 'config.json')
  }
  if (agentId === 'zoo-code') {
    return resolveZooCodePaths({ home: base, env }).settings
  }
  if (agentId === 'muse') {
    return join(base, '.config', 'muse', 'settings.json')
  }
  if (agentId === 'ante') {
    const dir =
      env.ANTE_HOME && String(env.ANTE_HOME).trim() ? env.ANTE_HOME.trim() : join(base, '.ante')
    return join(dir, 'catalog.json')
  }
  if (agentId === 'atomcode') {
    const dir =
      env.ATOMCODE_HOME && isAbsolute(env.ATOMCODE_HOME)
        ? env.ATOMCODE_HOME
        : join(base, '.atomcode')
    return join(dir, 'config.toml')
  }
  if (agentId === 'craft-agents') {
    const dir =
      env.CRAFT_CONFIG_DIR && String(env.CRAFT_CONFIG_DIR).trim()
        ? env.CRAFT_CONFIG_DIR.trim()
        : join(base, '.craft-agent')
    return join(dir, 'config.json')
  }
  if (agentId === 'openbot') {
    return join(resolveOpenBotDir(base, env), 'openbot-custom-providers-v1.json')
  }
  if (agentId === 'morph') {
    return env.MISTER_MORPH_CONFIG && String(env.MISTER_MORPH_CONFIG).trim()
      ? env.MISTER_MORPH_CONFIG.trim()
      : join(base, '.morph', 'config.yaml')
  }
  if (agentId === 'openpencil') {
    return join(resolveDesktopConfigDir('openpencil', base, env), 'settings.json')
  }
  if (agentId === 'astrbot') {
    const root =
      env.ASTRBOT_ROOT && String(env.ASTRBOT_ROOT).trim()
        ? env.ASTRBOT_ROOT.trim()
        : join(base, '.astrbot')
    return join(root, 'data', 'cmd_config.json')
  }
  if (agentId === 'snow') {
    const dir =
      env.SNOW_CONFIG_DIR && isAbsolute(env.SNOW_CONFIG_DIR)
        ? env.SNOW_CONFIG_DIR
        : join(base, '.snow')
    return join(dir, 'config.json')
  }
  if (agentId === 'grok-app') {
    return join(resolveGrokAppDir(base, env), 'agent-home', 'config.toml')
  }
  if (agentId === 'miniq') {
    return join(resolveMiniqDir(base, env), 'settings.json')
  }
  if (agentId === 'cc-haha') {
    const claudeDir =
      env.CLAUDE_CONFIG_DIR && String(env.CLAUDE_CONFIG_DIR).trim()
        ? env.CLAUDE_CONFIG_DIR.trim()
        : join(base, '.claude')
    return join(claudeDir, 'cc-haha', 'providers.json')
  }
  if (agentId === 'copilot-jetbrains') {
    return resolveCopilotJetBrainsPath({ home: base, env })
  }
  if (agentId === 'reasonix') {
    return resolveReasonixPaths({ home: base, env }).config
  }
  if (agentId === 'tuanjie-cowork') {
    return join(base, '.codely', 'settings.json')
  }
  if (agentId === 'nextai-translator') {
    return resolveNextAITranslatorPath({ home: base, env })
  }
  if (agentId === 'juggler') {
    return resolveJugglerPaths({ home: base, env }).accounts
  }
  if (agentId === 'open-code-review') {
    return join(base, '.opencodereview', 'config.json')
  }
  if (agentId === 'qwenpaw') {
    return resolveQwenPawPaths({ home: base, env }).provider
  }
  if (agentId === 'raycast') {
    return join(base, '.config', 'raycast', 'ai', 'providers.yaml')
  }
  if (agentId === 'openhanako') {
    return resolveHanakoPaths({ home: base, env }).catalog
  }
  if (agentId === 'liveagent') {
    return resolveLiveAgentPaths({ home: base, env }).config
  }
  if (agentId === 'deeptutor') {
    return resolveDeepTutorPath({ home: base, env })
  }
  if (agentId === 't3-code') {
    return resolveT3CodePath({ home: base, env })
  }
  if (agentId === 'openmausbot') {
    return resolveOpenMausBotPath({ home: base, env })
  }
  if (agentId === 'air' || agentId === 'air-ide') {
    return resolveAirPaths(agentId, { home: base, env }).acp
  }
  if (agentId === 'cline-cli') {
    return resolveClineCliPaths({ home: base, env }).providers
  }
  if (agentId === 'pencil') {
    return join(base, '.pencil', 'models.json')
  }
  if (agentId === 'paseo') {
    const dirRaw =
      env.PASEO_HOME && String(env.PASEO_HOME).trim() ? String(env.PASEO_HOME).trim() : ''
    const dir = dirRaw
      ? dirRaw === '~'
        ? base
        : dirRaw.startsWith('~/') || dirRaw.startsWith('~\\')
          ? join(base, dirRaw.slice(2))
          : dirRaw
      : join(base, '.paseo')
    return join(dir, 'config.json')
  }
  if (agentId === 'kiro-crew') {
    return resolveKiroCrewPaths({ home: base, env }).config
  }
  if (agentId === 'openchamber') {
    return resolveOpenChamberPaths({ home: base, env }).prefs
  }
  if (agentId === 'wox') {
    return resolveWoxDbPath({ home: base, env })
  }
  if (agentId === 'copilot-app') {
    return join(env.COPILOT_HOME || env.COPILOTHOME || join(base, '.copilot'), 'data.db')
  }
  if (agentId === 'orca') {
    // Orca 自身不保存 provider:它运行用户的 Codex 与 Claude Code CLI,这里以 Codex 配置路径作为状态锚点。
    return join(env.CODEX_HOME || join(base, '.codex'), 'config.toml')
  }
  if (agentId === 'agy') {
    return join(
      env.AGY_CONFIG_DIR || join(base, '.gemini', 'antigravity-cli'),
      'ihui-settings.json',
    )
  }
  if (agentId === 'infinitary') {
    return env.INFINITARY_CONNECTION_FILE || join(base, '.ihui-relay', 'infinitary', 'models.json')
  }
  if (agentId === 'cherrystudio') {
    return join(
      env.CHERRYSTUDIO_HOME || join(base, '.config', 'CherryStudio'),
      'Data',
      'cherrystudio.sqlite',
    )
  }
  if (agentId === 'aionui') {
    return join(env.AIONUI_HOME || join(base, '.config', 'AionUi'), 'aionui', 'aionui-backend.db')
  }
  if (agentId === 'cindy') {
    return join(env.CINDY_HOME || join(base, '.config', 'Cindy'), 'cindy.db')
  }
  if (agentId === 'lody') {
    return join(env.LODY_HOME || join(base, '.lody'), 'provider-import.url')
  }
  if (agentId === 'newmax') {
    const dir =
      env.NEWMAX_USER_DATA_DIR && isAbsolute(String(env.NEWMAX_USER_DATA_DIR))
        ? String(env.NEWMAX_USER_DATA_DIR)
        : join(base, '.newmax')
    return join(dir, 'newmax.db')
  }
  if (agentId === 'devin') {
    if (env.DEVIN_CONFIG_DIR) return join(env.DEVIN_CONFIG_DIR, 'config.json')
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (!isolated && process.platform === 'win32' && env.APPDATA)
      return join(env.APPDATA, 'devin', 'config.json')
    if (!isolated && env.XDG_CONFIG_HOME) return join(env.XDG_CONFIG_HOME, 'devin', 'config.json')
    return join(base, '.config', 'devin', 'config.json')
  }
  if (agentId === 'obsidian') {
    const vaults = resolveObsidianVaultPaths(base, env)
    const withPlugin = vaults.find((v) =>
      existsSync(join(v, '.obsidian', 'plugins', 'copilot', 'manifest.json')),
    )
    if (withPlugin) return join(withPlugin, '.obsidian', 'plugins', 'copilot', 'data.json')
    return join(resolveObsidianConfigDir(base, env), 'obsidian.json')
  }
  if (agentId === 'claude-science') return join(base, '.claude-science', 'launch-env')
  if (agentId === 'dim') return join(base, '.ihui-relay', 'dim', 'launch-env')
  if (agentId === 'cursor-local') return join(base, '.ihui-relay', 'cursor-local', 'launch-env')
  if (agentId === 'claude-desktop') return claudeDesktopProfilePath(base, env)
  if (agentId === 'alma') return join(base, '.alma', 'api.json')
  if (agentId === 'nowledgemem')
    return join(base, 'AppData', 'Roaming', 'co.nowledge.mem.desktop', 'remote_llm.json')
  if (agentId === 'kun') return join(resolveKunDataDir(base, env), 'model-connections.v2.json')
  if (agentId === 'avibe') return join(resolveAvibeHome(base, env), 'config', 'config.json')
  if (agentId === 'dsh-desktop')
    return join(resolveDshDesktopHome(base, env), 'profiles', 'desktop', 'cordis.patch.yml')
  if (agentId === 'dsbot')
    return join(resolveDsbotHome(base, env), 'profiles', 'ds-bot', 'cordis.patch.yml')
  if (agentId === 'aside') return asidePaths(base, env).models
  if (agentId === 'shelley')
    return shelleySocketPaths(base, env)[0] || join(base, '.config', 'shelley', 'shelley.sock')
  if (agentId === 'popagent') return join(base, 'Library', 'Preferences', 'ai.popagent.app.plist')
  if (agentId === 'tinycast')
    return join(base, 'Library', 'Preferences', 'com.abueammar.tinycast.plist')
  if (agentId === 'pi-desktop') {
    if (env.PI_DESKTOP_DATA_DIR) return join(env.PI_DESKTOP_DATA_DIR, 'pi.sqlite')
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (isolated) return join(base, '.pi-desktop', 'pi.sqlite')
    if (process.platform === 'win32' && env.APPDATA)
      return join(env.APPDATA, 'pi-desktop', 'pi.sqlite')
    if (process.platform === 'darwin')
      return join(base, 'Library', 'Application Support', 'pi-desktop', 'pi.sqlite')
    const dataDir = env.XDG_DATA_HOME
      ? join(env.XDG_DATA_HOME, 'pi-desktop')
      : join(base, '.local', 'share', 'pi-desktop')
    return join(dataDir, 'pi.sqlite')
  }
  if (PI_FAMILY_AGENT_IDS.has(agentId)) {
    return resolvePiAgentPaths(agentId, { home: base, env }).settings
  }
  throw new Error(`未知的 Agent: ${agentId}`)
}

/** Pi 系 Agent(2026-12-20 增):都用 Pi 的 settings.json + models.json 双文件格式,只有目录不同。 */
const PI_FAMILY_AGENT_IDS = new Set(['stepcode', 'omo', 'prime-agent', 'mu', 'feynman'])

function resolvePiAgentPaths(agentId, { home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let dir
  if (agentId === 'stepcode') {
    dir = env.STEPCODE_CONFIG_DIR || env.STEP_CODING_AGENT_DIR || join(base, '.stepcode')
  } else if (agentId === 'omo') {
    dir = env.OMO_CODING_AGENT_DIR || env.SENPI_CODING_AGENT_DIR || join(base, '.omo', 'agent')
  } else if (agentId === 'prime-agent') {
    dir = env.PRIME_AGENT_CODING_AGENT_DIR || join(base, '.prime', 'agent')
  } else if (agentId === 'mu') {
    dir =
      env.MU_AGENT_DIR ||
      env.MU_CODING_AGENT_DIR ||
      env.KYRN_AGENT_DIR ||
      env.KYRN_CODING_AGENT_DIR ||
      (existsSync(join(base, '.mu')) ? join(base, '.mu', 'agent') : join(base, '.kyrn', 'agent'))
  } else if (agentId === 'feynman') {
    dir = env.FEYNMAN_HOME
      ? join(env.FEYNMAN_HOME, '.feynman', 'agent')
      : join(base, '.feynman', 'agent')
  } else {
    throw new Error(`未知的 Pi 系 Agent: ${agentId}`)
  }
  return {
    settings: join(dir, agentId === 'stepcode' ? 'config.toml' : 'settings.json'),
    models: join(dir, 'models.json'),
  }
}

function readPiFamilyCombinedRaw(agentId, home, env) {
  const paths = resolvePiAgentPaths(agentId, { home, env })
  const settingsText = readIfExists(paths.settings)
  const modelsText = readIfExists(paths.models)
  if (!settingsText.trim() && !modelsText.trim()) return ''
  const modelsObj = modelsText.trim() ? JSON.parse(modelsText) : {}
  if (agentId === 'stepcode')
    return JSON.stringify({ settingsToml: settingsText, models: modelsObj })
  const settingsObj = settingsText.trim() ? JSON.parse(settingsText) : {}
  return JSON.stringify({ settings: settingsObj, models: modelsObj })
}

/**
 * omp(oh-my-pi,2026-12-20 增,第 49 家):~/.omp/agent 下 config.yml + models.yml(或 .yaml)。
 * 目录按 omp 官方规则:PI_CONFIG_DIR 改根;OMP_PROFILE/PI_PROFILE 走 profiles/<name>/agent;
 * 否则 PI_CODING_AGENT_DIR(绝对路径)或默认 agent。config.yml 写 modelRoles.default="ihui/<模型>",
 * models.yml 的 providers.ihui 块写 baseUrl/apiKey/api/models(含 fast 头)。
 */
function resolveOmpPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const root = env.PI_CONFIG_DIR ? join(base, env.PI_CONFIG_DIR) : join(base, '.omp')
  const profile = String(env.OMP_PROFILE || env.PI_PROFILE || '').trim()
  let dir
  if (profile && profile !== 'default') dir = join(root, 'profiles', profile, 'agent')
  else if (env.PI_CODING_AGENT_DIR && isAbsolute(env.PI_CODING_AGENT_DIR))
    dir = env.PI_CODING_AGENT_DIR
  else dir = join(root, 'agent')
  const pick = (name) => {
    const yml = join(dir, `${name}.yml`)
    const yaml = join(dir, `${name}.yaml`)
    if (!existsSync(yml) && existsSync(yaml)) return yaml
    return yml
  }
  return { config: pick('config'), models: pick('models') }
}

function readOmpCombinedRaw(home, env) {
  const paths = resolveOmpPaths({ home, env })
  const configText = readIfExists(paths.config)
  const modelsText = readIfExists(paths.models)
  if (!configText.trim() && !modelsText.trim()) return ''
  return JSON.stringify({ config: configText, models: modelsText })
}

function resolveCopilotPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dir = env.COPILOTHOME || join(base, '.copilot')
  return { providers: join(dir, 'providers.json'), settings: join(dir, 'settings.json') }
}

function readCopilotCombinedRaw(home, env) {
  const paths = resolveCopilotPaths({ home, env })
  const providersText = readIfExists(paths.providers)
  const settingsText = readIfExists(paths.settings)
  if (!providersText.trim() && !settingsText.trim()) return ''
  const providersObj = providersText.trim() ? JSON.parse(providersText) : {}
  const settingsObj = settingsText.trim() ? JSON.parse(settingsText) : {}
  return JSON.stringify({
    providers: Array.isArray(providersObj.providers) ? providersObj.providers : [],
    models: Array.isArray(providersObj.models) ? providersObj.models : [],
    model: typeof settingsObj.model === 'string' ? settingsObj.model : null,
  })
}

function resolveClinePaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dataDir = env.CLINE_DATA_DIR || join(base, '.cline', 'data')
  return { globalState: join(dataDir, 'globalState.json'), secrets: join(dataDir, 'secrets.json') }
}

function readClineCombinedRaw(home, env) {
  const paths = resolveClinePaths({ home, env })
  const globalText = readIfExists(paths.globalState)
  const secretsText = readIfExists(paths.secrets)
  if (!globalText.trim() && !secretsText.trim()) return ''
  const globalObj = globalText.trim() ? JSON.parse(globalText) : {}
  const secretsObj = secretsText.trim() ? JSON.parse(secretsText) : {}
  return JSON.stringify({
    ...globalObj,
    ...(secretsObj.openAiApiKey ? { openAiApiKey: secretsObj.openAiApiKey } : {}),
  })
}

export function maskSecret(value) {
  if (!value || typeof value !== 'string') return null
  if (value.length <= 8) return '****'
  return `${value.slice(0, 4)}****${value.slice(-4)}`
}

function stripTrailingSlash(url) {
  return String(url).trim().replace(/\/+$/, '')
}

function readIfExists(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : ''
}

let activeApplyJournal = null

function journalFilePath(home) {
  return join(home, '.ihui-relay', 'applied-journal.json')
}

function readApplyJournal(home) {
  const file = journalFilePath(home)
  if (!existsSync(file)) return { version: 1, agents: {} }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    if (data && typeof data === 'object' && data.agents && typeof data.agents === 'object')
      return data
  } catch {
    /* 损坏的撤销账本按空处理,不阻断写入 */
  }
  return { version: 1, agents: {} }
}

function writeApplyJournal(home, data) {
  const file = journalFilePath(home)
  if (Object.keys(data.agents ?? {}).length === 0) {
    rmSync(file, { force: true })
    return
  }
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
    renameSync(tmp, file)
  } catch (e) {
    try {
      rmSync(tmp, { force: true })
    } catch {
      /* 清理失败不掩盖原始错误 */
    }
    throw e
  }
}

function atomicWrite(path, content) {
  if (activeApplyJournal && !activeApplyJournal.files.has(path)) {
    const existed = existsSync(path)
    activeApplyJournal.files.set(path, {
      path: isAbsolute(path) ? path : join(activeApplyJournal.home, path),
      existed,
      beforeBase64: existed ? readFileSync(path).toString('base64') : null,
    })
  }
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
  try {
    writeFileSync(tmp, content, 'utf8')
    renameSync(tmp, path)
  } catch (e) {
    try {
      rmSync(tmp, { force: true })
    } catch {
      /* 清理失败不掩盖原始错误 */
    }
    throw e
  }
}

function backupFile(path, agentId, home) {
  const dir = join(home, '.ihui-relay', 'backups')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  let target = join(dir, `${agentId}-${stamp}.bak`)
  let n = 1
  while (existsSync(target)) {
    target = join(dir, `${agentId}-${stamp}-${n}.bak`)
    n += 1
  }
  copyFileSync(path, target)
  return target
}

/** 合并 Claude Code 的 ANTHROPIC_CUSTOM_HEADERS(换行分隔的 "Name: Value" 列表)。 */
function mergeHeaderLines(existing, name, value, enabled) {
  const lines = String(existing ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const lower = name.toLowerCase()
  const rest = lines.filter((l) => !l.toLowerCase().startsWith(`${lower}:`))
  if (enabled) rest.push(`${name}: ${value}`)
  return rest.join('\n')
}

function applyClaude(text, { gatewayBaseUrl, apiKey, model, fast, tiers }) {
  let out = text
  if (gatewayBaseUrl) {
    out = setJsonPath(
      out,
      ['env', 'ANTHROPIC_BASE_URL'],
      `${stripTrailingSlash(gatewayBaseUrl)}/v1/anthropic`,
    )
  }
  if (apiKey) out = setJsonPath(out, ['env', 'ANTHROPIC_API_KEY'], apiKey)
  if (model) out = setJsonPath(out, ['model'], model)
  if (fast !== undefined) {
    const existing = getJsonPath(out, ['env', 'ANTHROPIC_CUSTOM_HEADERS'])
    const merged = mergeHeaderLines(existing, FAST_HEADER_NAME, '1', fast)
    if (merged) out = setJsonPath(out, ['env', 'ANTHROPIC_CUSTOM_HEADERS'], merged)
    else out = deleteJsonPath(out, ['env', 'ANTHROPIC_CUSTOM_HEADERS'])
  }
  const tierPatch = normalizeClaudeTiers(tiers)
  if (tierPatch) {
    for (const key of CLAUDE_TIER_KEYS) {
      if (tierPatch[key] === undefined) continue
      const envKey = CLAUDE_TIER_MODEL_ENV[key]
      if (tierPatch[key]) out = setJsonPath(out, ['env', envKey], tierPatch[key])
      else out = deleteJsonPath(out, ['env', envKey])
    }
  }
  return out
}

function applyCodex(text, { gatewayBaseUrl, apiKey, model, fast }) {
  let out = text
  if (model) {
    out = setTomlValue(out, '', 'model', model)
    out = setTomlValue(out, '', 'model_provider', 'ihui')
  }
  if (gatewayBaseUrl || apiKey) {
    out = setTomlValue(out, 'model_providers.ihui', 'name', 'IHUI Gateway')
    if (gatewayBaseUrl) {
      out = setTomlValue(
        out,
        'model_providers.ihui',
        'base_url',
        `${stripTrailingSlash(gatewayBaseUrl)}/v1`,
      )
    }
    out = setTomlValue(out, 'model_providers.ihui', 'wire_api', 'responses')
    out = setTomlValue(out, 'model_providers.ihui', 'env_key', 'IHUI_API_KEY')
    if (apiKey) out = setTomlValue(out, 'auth', 'api_key', apiKey)
  }
  if (fast !== undefined) {
    const raw = getTomlRaw(out, 'model_providers.ihui', 'http_headers') ?? ''
    const hasMarker = raw.includes(FAST_HEADER_NAME)
    if (fast) {
      if (!hasMarker) {
        if (raw.trim()) {
          // 保留用户已有 header:在最后一个 } 前追加我们的标记
          const close = raw.lastIndexOf('}')
          const head = raw.slice(0, close).replace(/\s*$/, '')
          const sep = head === '{' ? '' : ', '
          out = setTomlRaw(
            out,
            'model_providers.ihui',
            'http_headers',
            `${head}${sep}"${FAST_HEADER_NAME}" = "1"${raw.slice(close)}`,
          )
        } else {
          out = setTomlValue(out, 'model_providers.ihui', 'http_headers', {
            [FAST_HEADER_NAME]: '1',
          })
        }
      }
    } else if (hasMarker) {
      // 去掉我们写入的标记;没有其它 header 就整键删掉,有则只删标记项
      const stripped = raw
        .replace(/,\s*"X-IHUI-Fast-Mode"\s*=\s*"1"/, '')
        .replace(/"X-IHUI-Fast-Mode"\s*=\s*"1"\s*,?\s*/, '')
      if (/^\{\s*\}$/.test(stripped.trim())) {
        out = deleteTomlKey(out, 'model_providers.ihui', 'http_headers')
      } else {
        out = setTomlRaw(out, 'model_providers.ihui', 'http_headers', stripped)
      }
    }
  }
  return out
}

function applyGemini(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (apiKey) out = setEnvValue(out, 'GEMINI_API_KEY', apiKey)
  if (gatewayBaseUrl)
    out = setEnvValue(out, 'GOOGLE_GEMINI_BASE_URL', stripTrailingSlash(gatewayBaseUrl))
  if (model) out = setEnvValue(out, 'GEMINI_MODEL', model)
  return out
}

/** Qwen Code 0.x:~/.qwen/.env 的 OPENAI 兼容三件套(与 Gemini CLI 同走 .env 手术式编辑)。 */
function applyQwen(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (apiKey) out = setEnvValue(out, 'OPENAI_API_KEY', apiKey)
  if (gatewayBaseUrl)
    out = setEnvValue(out, 'OPENAI_BASE_URL', `${stripTrailingSlash(gatewayBaseUrl)}/v1`)
  if (model) out = setEnvValue(out, 'OPENAI_MODEL', model)
  return out
}

const QWEN_ENV_KEY = 'MAGPIE_QWEN_API_KEY'

function qwenWireId(model) {
  return String(model || '')
    .trim()
    .replace(/^magpie\//, '')
}

/** 从 settings.json 解析 Qwen Code 状态(优先 1.x providers.magpie,其次 0.x modelProviders.openai / model.name)。 */
function parseQwenSettingsFields(raw) {
  const fields = { baseUrl: null, model: null, apiKey: null, fast: false, tiers: emptyTiers() }
  if (!raw || !String(raw).trim()) return fields
  let obj
  try {
    obj = JSON.parse(raw)
  } catch {
    return fields
  }
  if (!obj || typeof obj !== 'object') return fields
  const prov =
    obj.providers &&
    typeof obj.providers.magpie === 'object' &&
    !Array.isArray(obj.providers.magpie)
      ? obj.providers.magpie
      : null
  if (prov) {
    if (typeof prov.baseUrl === 'string') fields.baseUrl = prov.baseUrl
    if (typeof prov.apiKey === 'string') fields.apiKey = prov.apiKey
    const name = typeof obj.model?.name === 'string' ? obj.model.name : ''
    if (name.startsWith('magpie/')) fields.model = name.slice('magpie/'.length)
    else if (typeof prov.model === 'string' && prov.model) fields.model = prov.model
    return fields
  }
  const entries = Array.isArray(obj.modelProviders?.openai) ? obj.modelProviders.openai : []
  const ours =
    entries.find((e) => e && typeof e === 'object' && e.envKey === QWEN_ENV_KEY) || entries[0]
  if (ours && typeof ours === 'object') {
    if (typeof ours.baseUrl === 'string') fields.baseUrl = ours.baseUrl
    if (typeof ours.envKey === 'string' && obj.env && typeof obj.env[ours.envKey] === 'string')
      fields.apiKey = obj.env[ours.envKey]
  }
  if (typeof obj.model?.name === 'string') fields.model = obj.model.name
  if (typeof obj.security?.auth?.apiKey === 'string' && !fields.apiKey)
    fields.apiKey = obj.security.auth.apiKey
  return fields
}

/**
 * Qwen Code 0.x settings.json:modelProviders.openai 条目引用 env.MAGPIE_QWEN_API_KEY,裸 wire id。
 * 保留用户自己的条目与手写能力字段,同步 security.auth.selectedType=openai。
 */
function applyQwen0xSettings(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  let obj = {}
  try {
    obj = out.trim() ? JSON.parse(out) : {}
  } catch {
    obj = {}
  }
  const wire = qwenWireId(model)
  const base = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : ''
  const existing = Array.isArray(obj.modelProviders?.openai) ? obj.modelProviders.openai : []
  if (!wire && !base && !apiKey) return out
  const kept = existing.filter((e) => e && typeof e === 'object' && e.envKey !== QWEN_ENV_KEY)
  const prevSame = existing.find(
    (e) => e && typeof e === 'object' && e.envKey === QWEN_ENV_KEY && e.id === wire,
  )
  if (wire) {
    const entry = {
      ...(prevSame && typeof prevSame === 'object' ? prevSame : {}),
      envKey: QWEN_ENV_KEY,
      id: wire,
    }
    if (base) entry.baseUrl = base
    entry.name =
      typeof prevSame?.name === 'string' && prevSame.name ? prevSame.name : `magpie/${wire}`
    kept.push(entry)
  }
  if (kept.length > 0) out = setJsonPath(out, ['modelProviders', 'openai'], kept)
  if (wire) {
    out = setJsonPath(out, ['model', 'name'], wire)
    out = setJsonPath(out, ['security', 'auth', 'selectedType'], 'openai')
  }
  if (apiKey) out = setJsonPath(out, ['env', QWEN_ENV_KEY], apiKey)
  return out
}

/**
 * Qwen Code 1.x settings.json:providers.magpie 成员 {baseUrl, apiKey, model, models[]},
 * models[] 条目 {model, displayName, capabilities};model.name = magpie/<wire id>;
 * security.auth.selectedType=openai。同时清掉旧 0.x 的 magpie 自身接线(modelProviders 里 envKey 条目、env 键、model.baseUrl)。
 */
function applyQwen1xSettings(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text.trim() ? text : '{}\n'
  let obj
  try {
    obj = JSON.parse(out)
  } catch {
    obj = {}
  }
  const wire = qwenWireId(model)
  if (!wire && !gatewayBaseUrl && !apiKey) return out
  const prevProv =
    obj &&
    obj.providers &&
    typeof obj.providers.magpie === 'object' &&
    !Array.isArray(obj.providers.magpie)
      ? obj.providers.magpie
      : {}
  const prevModels = Array.isArray(prevProv.models)
    ? prevProv.models.filter((m) => m && typeof m === 'object')
    : []
  const models = prevModels.map((m) => ({ ...m }))
  if (wire) {
    const idx = models.findIndex((m) => m.model === wire)
    const prevSame = idx >= 0 ? models[idx] : null
    const entry = {
      ...(prevSame || {}),
      model: wire,
      displayName:
        typeof prevSame?.displayName === 'string' && prevSame.displayName
          ? prevSame.displayName
          : wire,
    }
    if (idx >= 0) models[idx] = entry
    else models.push(entry)
  }
  const provider = { ...prevProv, models }
  if (gatewayBaseUrl) provider.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) provider.apiKey = apiKey
  if (wire) provider.model = wire
  out = setJsonPath(out, ['providers', 'magpie'], provider)
  if (wire) {
    out = setJsonPath(out, ['model', 'name'], `magpie/${wire}`)
    // 1.x 的 model 只认 name;清 0.x 遗留的 baseUrl
    if (Object.prototype.hasOwnProperty.call(obj.model || {}, 'baseUrl'))
      out = deleteJsonPath(out, ['model', 'baseUrl'])
    out = setJsonPath(out, ['security', 'auth', 'selectedType'], 'openai')
  }
  // 清理旧 0.x 的 magpie 自身接线,用户手写条目保留
  const legacyEntries = Array.isArray(obj.modelProviders?.openai) ? obj.modelProviders.openai : []
  const remaining = legacyEntries.filter(
    (e) => e && typeof e === 'object' && e.envKey !== QWEN_ENV_KEY,
  )
  if (remaining.length !== legacyEntries.length) {
    if (remaining.length > 0) out = setJsonPath(out, ['modelProviders', 'openai'], remaining)
    else {
      out = deleteJsonPath(out, ['modelProviders', 'openai'])
      if (Object.keys(obj.modelProviders || {}).filter((k) => k !== 'openai').length === 0)
        out = deleteJsonPath(out, ['modelProviders'])
    }
  }
  const legacyEnv =
    obj.env && typeof obj.env[QWEN_ENV_KEY] === 'string' ? obj.env[QWEN_ENV_KEY] : null
  if (legacyEnv && legacyEnv === apiKey) {
    out = deleteJsonPath(out, ['env', QWEN_ENV_KEY])
    if (obj.env && Object.keys(obj.env).filter((k) => k !== QWEN_ENV_KEY).length === 0)
      out = deleteJsonPath(out, ['env'])
  }
  return out
}

/** Qwen Code 双形态接线入口:1.x 写 providers.magpie,0.x 保留 .env 并同步 modelProviders.openai。 */
function applyQwenAgent(opts) {
  const { home: base, env, dryRun, gatewayBaseUrl, apiKey, model, fast, tiers } = opts
  const dir = qwenConfigDir({ home: base, env })
  const isV1 = qwenIsV1({ home: base, env })
  const envPath = join(dir, '.env')
  const settingsPath = join(dir, 'settings.json')
  const rawEnv = readIfExists(envPath)
  const rawSettings = readIfExists(settingsPath)
  const path = isV1 ? settingsPath : envPath
  let nextEnv = rawEnv
  let nextSettings = rawSettings
  if (isV1) nextSettings = applyQwen1xSettings(rawSettings, { gatewayBaseUrl, apiKey, model })
  else {
    nextEnv = applyQwen(rawEnv, { gatewayBaseUrl, apiKey, model })
    nextSettings = applyQwen0xSettings(rawSettings, { gatewayBaseUrl, apiKey, model })
  }
  const before = readAgentState('qwen-code', { home: base, env })
  const changed = nextEnv !== rawEnv || nextSettings !== rawSettings
  const result = {
    agent: 'qwen-code',
    label: AGENT_LABELS['qwen-code'],
    path,
    changed,
    dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Qwen Code 配置没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  if (!changed) return result
  if (dryRun) {
    try {
      const afterFields = isV1
        ? parseQwenSettingsFields(nextSettings)
        : parseAgentFields('qwen-code', nextEnv)
      result.after = stateFromFields(afterFields, emptyState('qwen-code', path, true))
    } catch {
      result.after = before
    }
    return result
  }
  if (existsSync(envPath) && nextEnv !== rawEnv) {
    backupFile(envPath, 'qwen-code-env', base)
    result.backupPath = envPath
  }
  if (existsSync(settingsPath) && nextSettings !== rawSettings) {
    backupFile(settingsPath, 'qwen-code', base)
    if (!result.backupPath) result.backupPath = settingsPath
  }
  if (nextEnv !== rawEnv) atomicWrite(envPath, nextEnv)
  if (nextSettings !== rawSettings) atomicWrite(settingsPath, nextSettings)
  result.after = readAgentState('qwen-code', { home: base, env })
  return result
}

/**
 * Kimi CLI:~/.kimi/config.toml。
 * 已对照官方配置文档:providers.<name> 需 type/base_url/api_key;models.<name> 需 provider/model/max_context_size;
 * 顶层 default_model 指向模型键。走同一个 surgical-toml 手术式编辑器,原有段落与注释保留。
 */
function applyKimi(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai_legacy')
    out = setTomlValue(
      out,
      'providers.ihui',
      'base_url',
      `${stripTrailingSlash(gatewayBaseUrl)}/v1`,
    )
  } else if (apiKey) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai_legacy')
  }
  if (apiKey) out = setTomlValue(out, 'providers.ihui', 'api_key', apiKey)
  if (model) {
    const section = `models."${String(model).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
    out = setTomlValue(out, section, 'provider', 'ihui')
    out = setTomlValue(out, section, 'model', model)
    if (getTomlValue(out, section, 'max_context_size') === undefined) {
      out = setTomlValue(out, section, 'max_context_size', 262144)
    }
    out = setTomlValue(out, '', 'default_model', model)
  }
  return out
}

/**
 * OpenCode:同时写两套键——项目 bootstrap 约定的 `models.openai.base_url / api_key`
 * （见 developer-relay-bootstrap.ts），以及 opencode 当前配置 schema 的
 * `provider.ihui.options.baseURL / apiKey` + `provider.ihui.models[model]` + 顶层 `model`。
 */
function applyOpencode(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  const base = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : null
  if (base) out = setJsonPath(out, ['models', 'openai', 'base_url'], base)
  if (apiKey) out = setJsonPath(out, ['models', 'openai', 'api_key'], apiKey)
  if (base) out = setJsonPath(out, ['provider', 'ihui', 'options', 'baseURL'], base)
  if (apiKey) out = setJsonPath(out, ['provider', 'ihui', 'options', 'apiKey'], apiKey)
  if (base || apiKey)
    out = setJsonPath(out, ['provider', 'ihui', 'npm'], '@ai-sdk/openai-compatible')
  if (model) {
    out = setJsonPath(out, ['provider', 'ihui', 'models', model], {})
    out = setJsonPath(out, ['model'], `ihui/${model}`)
  }
  return out
}

/**
 * Crush(2026-12-20 增,第七家):~/.config/crush/crush.json。已对照官方/集成文档:
 * providers.<id> 需 type="openai-compat"(OpenAI 兼容必须带 /v1)、base_url、api_key、models 数组;
 * 顶层 models.large / models.small 显式指定默认模型(防 shell 里残留的 OPENAI_API_KEY 等被自动选用)。
 * 复用同一个 surgical-json 手术式编辑器;extra_headers 写 fast 请求头;已有其它 provider 与自定义字段保留。
 */
function applyCrush(text, { gatewayBaseUrl, apiKey, model, fast }) {
  let out = text
  const base = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : null
  const existing = getJsonPath(out, ['providers', 'ihui'])
  const provider =
    existing && typeof existing === 'object' && !Array.isArray(existing) ? { ...existing } : {}
  let touched = false
  if (base) {
    provider.type = 'openai-compat'
    provider.base_url = base
    touched = true
  }
  if (apiKey) {
    provider.type = provider.type ?? 'openai-compat'
    provider.api_key = apiKey
    touched = true
  }
  if (fast !== undefined) {
    const cur =
      provider.extra_headers &&
      typeof provider.extra_headers === 'object' &&
      !Array.isArray(provider.extra_headers)
        ? { ...provider.extra_headers }
        : {}
    const hasKey = Object.keys(cur).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase())
    if (fast === true) {
      if (!hasKey) cur[FAST_HEADER_NAME] = '1'
      provider.extra_headers = cur
      provider.type = provider.type ?? 'openai-compat'
      touched = true
    } else if (hasKey) {
      for (const k of Object.keys(cur)) {
        if (k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()) delete cur[k]
      }
      if (Object.keys(cur).length === 0) delete provider.extra_headers
      else provider.extra_headers = cur
      touched = true
    }
  }
  if (model) {
    const list = Array.isArray(provider.models) ? provider.models.slice() : []
    if (!list.some((m) => m && typeof m === 'object' && m.id === model))
      list.push({ id: model, name: model })
    provider.models = list
    if (provider.name === undefined) provider.name = 'IHUI'
    if (provider.discover_models === undefined) provider.discover_models = true
    touched = true
  }
  if (touched && JSON.stringify(existing) !== JSON.stringify(provider)) {
    out = setJsonPath(out, ['providers', 'ihui'], provider)
  }
  if (model) {
    // 语义相同就不重写(首次插入与后续替换的排版不同,逐字节比会误报「有变化」破坏幂等)
    const pick = { provider: 'ihui', model }
    if (JSON.stringify(getJsonPath(out, ['models', 'large'])) !== JSON.stringify(pick)) {
      out = setJsonPath(out, ['models', 'large'], pick)
    }
    if (JSON.stringify(getJsonPath(out, ['models', 'small'])) !== JSON.stringify(pick)) {
      out = setJsonPath(out, ['models', 'small'], pick)
    }
  }
  return out
}

/**
 * Aider(2026-12-20 增,第八家):~/.aider.conf.yml 扁平 YAML。
 * 已对照官方/集成文档:openai-api-base 填 <网关根>/v1,openai-api-key 填 Key,model 用 openai/<模型名> 前缀。
 * 复用同一套 surgical-yaml 手术式编辑,保留注释与其它设置(weak-model 等原样不动)。
 */
function applyAider(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl)
    out = setYamlScalar(out, 'openai-api-base', `${stripTrailingSlash(gatewayBaseUrl)}/v1`)
  if (apiKey) out = setYamlScalar(out, 'openai-api-key', apiKey)
  if (model) out = setYamlScalar(out, 'model', `openai/${model}`)
  return out
}

/**
 * Zed(2026-12-20 增,第九家):settings.json 的 language_models.openai_compatible.ihui。
 * 已对照官方文档(zed.dev/docs/ai/use-api-access):api_url 带 /v1;available_models 需显式列出模型与 max_tokens;
 * API Key 按官方口径不进 settings.json(由系统钥匙串或环境变量 IHUI_API_KEY 提供,apply 时附说明)。
 * 复用同一套 surgical-json 手术式编辑,保留 theme 等其它设置与其它 provider。
 */
function applyZed(text, { gatewayBaseUrl, model }) {
  let out = text
  const existing = getJsonPath(out, ['language_models', 'openai_compatible', 'ihui'])
  const provider =
    existing && typeof existing === 'object' && !Array.isArray(existing) ? { ...existing } : {}
  let touched = false
  if (gatewayBaseUrl) {
    provider.api_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    touched = true
  }
  if (model) {
    const list = Array.isArray(provider.available_models) ? provider.available_models.slice() : []
    if (!list.some((m) => m && typeof m === 'object' && m.name === model)) {
      list.push({ name: model, display_name: model, max_tokens: 128000 })
    }
    provider.available_models = list
    touched = true
  }
  if (touched && JSON.stringify(existing) !== JSON.stringify(provider)) {
    out = setJsonPath(out, ['language_models', 'openai_compatible', 'ihui'], provider)
  }
  return out
}

/**
 * Goose(2026-12-20 增,第十家):~/.config/goose/config.yaml。
 * 已对照官方 providers 文档:GOOSE_PROVIDER=openai、GOOSE_MODEL、OPENAI_HOST(只到域名/端口,不带路径)、
 * OPENAI_BASE_PATH 默认 v1/chat/completions、OPENAI_CUSTOM_HEADERS 形如 HEADER_A=VALUE_A,HEADER_B=VALUE_B。
 * 复用同一套 surgical-yaml(顶层标量键)保留 extensions 等缩进块与注释。
 */
function mergeGooseHeaders(existing, enabled) {
  const parts = String(existing ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((entry) => {
      const idx = entry.indexOf('=')
      const name = idx >= 0 ? entry.slice(0, idx).trim() : entry.trim()
      return name.toLowerCase() !== FAST_HEADER_NAME.toLowerCase()
    })
  if (enabled) parts.push(`${FAST_HEADER_NAME}=1`)
  return parts.join(',')
}

function gooseHostOf(gatewayBaseUrl) {
  return stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')
}

function applyGoose(text, { gatewayBaseUrl, apiKey, model, fast }) {
  let out = text
  if (gatewayBaseUrl) {
    out = setYamlScalar(out, 'GOOSE_PROVIDER', 'openai')
    out = setYamlScalar(out, 'OPENAI_HOST', gooseHostOf(gatewayBaseUrl))
    out = setYamlScalar(out, 'OPENAI_BASE_PATH', '/v1/chat/completions')
  }
  if (model) out = setYamlScalar(out, 'GOOSE_MODEL', model)
  if (apiKey) out = setYamlScalar(out, 'OPENAI_API_KEY', apiKey)
  if (fast === true) {
    const merged = mergeGooseHeaders(getYamlScalar(out, 'OPENAI_CUSTOM_HEADERS'), true)
    out = setYamlScalar(out, 'OPENAI_CUSTOM_HEADERS', merged)
  } else if (fast === false) {
    const current = getYamlScalar(out, 'OPENAI_CUSTOM_HEADERS')
    if (current) {
      const merged = mergeGooseHeaders(current, false)
      out = merged
        ? setYamlScalar(out, 'OPENAI_CUSTOM_HEADERS', merged)
        : deleteYamlScalar(out, 'OPENAI_CUSTOM_HEADERS')
    }
  }
  return out
}

/**
 * Cline(2026-12-20 增,第十一家):~/.cline/data/globalState.json + secrets.json。
 * 已对照 Cline CLI/集成文档:apiProvider=openai、openAiBaseUrl、openAiModelId 在 globalState.json,
 * openAiApiKey 在 secrets.json;两文件都走同一套 surgical-json,其它设置(telemetry 等)原样保留。
 */
function applyClineGlobal(text, { gatewayBaseUrl, model }) {
  let out = text
  if (gatewayBaseUrl)
    out = setJsonPath(out, ['openAiBaseUrl'], `${stripTrailingSlash(gatewayBaseUrl)}/v1`)
  if (gatewayBaseUrl || model) out = setJsonPath(out, ['apiProvider'], 'openai')
  if (model) out = setJsonPath(out, ['openAiModelId'], model)
  return out
}

function applyClineSecrets(text, { apiKey }) {
  return apiKey ? setJsonPath(text, ['openAiApiKey'], apiKey) : text
}

/**
 * Copilot CLI(2026-12-20 增,第十二家):~/.copilot/providers.json + settings.json。
 * 已对照官方/集成文档:providers 数组项 { name, type:'openai', wireApi:'completions', baseUrl, apiKey },
 * models 数组项 { id, provider },settings.json 的 model 必须写成 <provider>/<模型>(否则 Copilot CLI 无默认模型)。
 * 保留其它 provider / 模型;语义比对避免空改与排版抖动造成幂等误报。
 */
function applyCopilotProviders(text, { gatewayBaseUrl, apiKey, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const providers = Array.isArray(rawObj.providers)
    ? rawObj.providers.map((p) => (p && typeof p === 'object' ? { ...p } : p))
    : []
  const models = Array.isArray(rawObj.models)
    ? rawObj.models.map((m) => (m && typeof m === 'object' ? { ...m } : m))
    : []
  let idx = providers.findIndex((p) => p && typeof p === 'object' && p.name === 'ihui')
  const existing = idx >= 0 ? providers[idx] : {}
  const entry = { ...existing, name: 'ihui', type: 'openai', wireApi: 'completions' }
  if (gatewayBaseUrl) entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) entry.apiKey = apiKey
  if (idx >= 0) providers[idx] = entry
  else if (entry.baseUrl) providers.push(entry)
  if (
    model &&
    !models.some((m) => m && typeof m === 'object' && m.provider === 'ihui' && m.id === model)
  ) {
    models.push({ id: model, provider: 'ihui' })
  }
  const nextObj = { ...rawObj, providers, models }
  if (JSON.stringify(nextObj) === original) return text
  let out = setJsonPath(text, ['providers'], providers)
  out = setJsonPath(out, ['models'], models)
  return out
}

function applyCopilotSettings(text, { model }) {
  if (!model) return text
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const nextObj = { ...rawObj, model: `ihui/${model}` }
  if (JSON.stringify(nextObj) === JSON.stringify(rawObj)) return text
  return setJsonPath(text, ['model'], `ihui/${model}`)
}

/**
 * Hermes Agent(2026-12-20 增,第十三家):~/.hermes/config.yaml(Windows %LOCALAPPDATA%\hermes\config.yaml)。
 * 已对照官方/云厂商文档:model: 段下 provider: custom、base_url、default、api_key,OpenAI 兼容显式写 api_mode: chat_completions。
 * 复用同一套 surgical-yaml 的嵌套段编辑,保留 platforms/telegram 等其它顶层块与注释。
 */
function applyHermes(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl) {
    out = setYamlMappingScalar(out, 'model', 'provider', 'custom')
    out = setYamlMappingScalar(out, 'model', 'base_url', `${stripTrailingSlash(gatewayBaseUrl)}/v1`)
    out = setYamlMappingScalar(out, 'model', 'api_mode', 'chat_completions')
  }
  if (model) out = setYamlMappingScalar(out, 'model', 'default', model)
  if (apiKey) out = setYamlMappingScalar(out, 'model', 'api_key', apiKey)
  return out
}

/**
 * ZCode(2026-12-20 增,第十四家):~/.zcode/v2/provider_config.json。
 * 已对照官方/集成文档:config.providerConfigRules.providerRules[] 里每个 provider 有 providerId/providerName/config
 * (access.type=api-key + access.apiKey,api.type=openai-chat-completions + api.baseUrl,personalModelIds[]),
 * config.defaultModelSelection 指定默认 { providerId, modelId }。保留其它 provider 与 modelConfigRules。
 */
function applyZcode(text, { gatewayBaseUrl, apiKey, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  if (!nextObj.schemaVersion) nextObj.schemaVersion = 1
  if (!nextObj.config || typeof nextObj.config !== 'object') nextObj.config = {}
  const cfg = nextObj.config
  if (!cfg.providerConfigRules || typeof cfg.providerConfigRules !== 'object') {
    cfg.providerConfigRules = { providerRules: [] }
  }
  const pcr = cfg.providerConfigRules
  if (!Array.isArray(pcr.providerRules)) pcr.providerRules = []
  let idx = pcr.providerRules.findIndex(
    (r) => r && typeof r === 'object' && r.providerId === 'ihui',
  )
  if (idx < 0 && (gatewayBaseUrl || model)) {
    pcr.providerRules.push({ providerId: 'ihui' })
    idx = pcr.providerRules.length - 1
  }
  if (idx >= 0) {
    const rule = { ...pcr.providerRules[idx], providerId: 'ihui', providerName: 'IHUI' }
    const conf = rule.config && typeof rule.config === 'object' ? { ...rule.config } : {}
    const access = conf.access && typeof conf.access === 'object' ? { ...conf.access } : {}
    const api = conf.api && typeof conf.api === 'object' ? { ...conf.api } : {}
    if (gatewayBaseUrl) {
      api.type = 'openai-chat-completions'
      api.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    }
    if (apiKey) {
      access.type = 'api-key'
      access.apiKey = apiKey
    }
    conf.access = access
    conf.api = api
    if (model) {
      const ids = Array.isArray(conf.personalModelIds) ? conf.personalModelIds.slice() : []
      if (!ids.includes(model)) ids.push(model)
      conf.personalModelIds = ids
    }
    rule.config = conf
    pcr.providerRules[idx] = rule
  }
  if (model) {
    cfg.defaultModelSelection = {
      ...(cfg.defaultModelSelection || {}),
      providerId: 'ihui',
      modelId: model,
    }
  }
  if (JSON.stringify(nextObj) === original) return text
  let out = text
  out = setJsonPath(out, ['schemaVersion'], nextObj.schemaVersion)
  out = setJsonPath(out, ['config', 'providerConfigRules'], pcr)
  if (nextObj.config.defaultModelSelection) {
    out = setJsonPath(
      out,
      ['config', 'defaultModelSelection'],
      nextObj.config.defaultModelSelection,
    )
  }
  if (!nextObj.config.modelConfigRules) {
    // 保持官方示例形态:缺省补空规则对象
    out = setJsonPath(out, ['config', 'modelConfigRules'], {
      providerModelRules: [],
      manualProviderModelRules: [],
    })
  }
  return out
}

/**
 * Kimi Code(2026-12-20 增,第十五家):~/.kimi-code/config.toml(KIMI_CODE_HOME 可改目录)。
 * 已对照官方文档:顶层 default_model = "ihui/<模型>";[providers.ihui] type="openai"、base_url、api_key(或 api_key_env 二选一);
 * [models."ihui/<模型>"] provider/model/max_context_size(必填)。走同一个 surgical-toml。
 */
function applyKimiCode(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai')
    out = setTomlValue(
      out,
      'providers.ihui',
      'base_url',
      `${stripTrailingSlash(gatewayBaseUrl)}/v1`,
    )
  } else if (apiKey) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai')
  }
  if (apiKey) {
    out = setTomlValue(out, 'providers.ihui', 'api_key', apiKey)
    if (getTomlValue(out, 'providers.ihui', 'api_key_env') !== undefined) {
      out = deleteTomlKey(out, 'providers.ihui', 'api_key_env')
    }
  }
  if (model) {
    const alias = `ihui/${model}`
    const section = `models."${alias.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
    out = setTomlValue(out, section, 'provider', 'ihui')
    out = setTomlValue(out, section, 'model', model)
    if (getTomlValue(out, section, 'max_context_size') === undefined) {
      out = setTomlValue(out, section, 'max_context_size', 262144)
    }
    out = setTomlValue(out, '', 'default_model', alias)
  }
  return out
}

/**
 * CodeBuddy / WorkBuddy 共用的 models.json 写入口(2026-12-20 增,第十六/十七家):
 * 两者都读 ~/<agent>/models.json 的 models[] + availableModels[];url 必须是完整 /v1/chat/completions 接口地址。
 * 同一个实现服务两家(单一真相源),保留其它模型与顶层字段。
 */
function applyModelsJson(text, { gatewayBaseUrl, apiKey, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  const models = Array.isArray(nextObj.models) ? nextObj.models.slice() : []
  const targetIdx = model
    ? models.findIndex((m) => m && typeof m === 'object' && m.id === model)
    : models.findIndex((m) => m && typeof m === 'object')
  if (model || (targetIdx >= 0 && (gatewayBaseUrl || apiKey))) {
    const idx = targetIdx
    const entry =
      idx >= 0
        ? { ...models[idx] }
        : {
            id: model,
            name: model,
            vendor: 'Custom',
            maxInputTokens: 128000,
            maxOutputTokens: 8192,
            supportsToolCall: true,
          }
    if (gatewayBaseUrl) entry.url = `${stripTrailingSlash(gatewayBaseUrl)}/v1/chat/completions`
    if (apiKey) entry.apiKey = apiKey
    if (idx >= 0) models[idx] = entry
    else models.push(entry)
    nextObj.models = models
    const avail = Array.isArray(nextObj.availableModels) ? nextObj.availableModels.slice() : []
    if (model && !avail.includes(model)) avail.push(model)
    if (avail.length > 0) nextObj.availableModels = avail
  }
  if (JSON.stringify(nextObj) === original) return text
  let out = setJsonPath(text, ['models'], nextObj.models)
  if (nextObj.availableModels) out = setJsonPath(out, ['availableModels'], nextObj.availableModels)
  return out
}

/** 读 models.json 中当前选中的模型条目(优先 availableModels[0],否则首个模型)。 */
function parseModelsJsonFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const models = Array.isArray(obj.models) ? obj.models : []
  const preferred =
    Array.isArray(obj.availableModels) && obj.availableModels.length > 0
      ? obj.availableModels[0]
      : null
  const entry = preferred
    ? (models.find((m) => m && typeof m === 'object' && m.id === preferred) ?? models[0])
    : models[0]
  const url =
    entry && typeof entry === 'object' && typeof entry.url === 'string'
      ? entry.url.replace(/\/chat\/completions\/?$/, '')
      : null
  return {
    baseUrl: url,
    model: entry && typeof entry === 'object' && typeof entry.id === 'string' ? entry.id : null,
    apiKey:
      entry && typeof entry === 'object' && typeof entry.apiKey === 'string' ? entry.apiKey : null,
  }
}

/**
 * Antigravity CLI(2026-12-20 增):~/.gemini/antigravity-cli/settings.json。
 * 官方文档:设置 modelProvider="gemini" 后用 GEMINI_API_KEY 走 Gemini API;自定义网关用 GOOGLE_GEMINI_BASE_URL。
 * Key 不写进 settings(按官方口径走环境变量),apply 时在 notes 里给出要导出的两个环境变量。
 */
function applyAntigravity(text, { gatewayBaseUrl, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const nextObj = { ...rawObj }
  if (gatewayBaseUrl || model) nextObj.modelProvider = 'gemini'
  if (model) nextObj.model = model
  if (JSON.stringify(nextObj) === JSON.stringify(rawObj)) return text
  let out = text
  if (nextObj.modelProvider) out = setJsonPath(out, ['modelProvider'], nextObj.modelProvider)
  if (model) out = setJsonPath(out, ['model'], model)
  return out
}

/**
 * Command Code(2026-12-20 增):~/.commandcode/providers.json。
 * 官方 BYOK 文档:provider.<id> = { name, baseURL, apiKey, models: {<模型>: {}}, headers? };
 * apiKey 必须是环境变量引用($VAR / {env:VAR}),明文被拒绝,故固定写 $IHUI_API_KEY 并在 notes 提示导出真实 Key。
 */
function applyCommandCode(text, { gatewayBaseUrl, apiKey, model, fast }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  if (!nextObj.provider || typeof nextObj.provider !== 'object' || Array.isArray(nextObj.provider))
    nextObj.provider = {}
  const existing =
    nextObj.provider.ihui && typeof nextObj.provider.ihui === 'object'
      ? nextObj.provider.ihui
      : null
  if (!existing && !gatewayBaseUrl && !model) return text
  const entry = { ...(existing || {}), name: existing?.name ?? 'IHUI' }
  if (gatewayBaseUrl) entry.baseURL = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey || gatewayBaseUrl || model) entry.apiKey = '$IHUI_API_KEY'
  if (model) {
    entry.models =
      existing?.models && typeof existing.models === 'object' ? { ...existing.models } : {}
    if (!Object.prototype.hasOwnProperty.call(entry.models, model)) entry.models[model] = {}
  }
  if (fast === true) entry.headers = { ...(existing?.headers || {}), [FAST_HEADER_NAME]: '1' }
  else if (fast === false && existing?.headers && typeof existing.headers === 'object') {
    const headers = {}
    for (const [k, v] of Object.entries(existing.headers)) {
      if (k.toLowerCase() !== FAST_HEADER_NAME.toLowerCase()) headers[k] = v
    }
    if (Object.keys(headers).length > 0) entry.headers = headers
    else delete entry.headers
  }
  nextObj.provider.ihui = entry
  if (JSON.stringify(nextObj) === original) return text
  return setJsonPath(text, ['provider'], nextObj.provider)
}

/**
 * Factory Droid(2026-12-20 增):~/.factory/settings.json。
 * 官方 BYOK 文档:customModels[] 项 { displayName, model, baseUrl, apiKey, provider:'generic-chat-completion-api', maxOutputTokens };
 * sessionDefaultSettings.model 用 "custom:<模型>" 选为默认。保留其它自定义模型与设置。
 */
function applyDroid(text, { gatewayBaseUrl, apiKey, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  const models = Array.isArray(nextObj.customModels) ? nextObj.customModels.slice() : []
  let idx = model ? models.findIndex((m) => m && typeof m === 'object' && m.model === model) : -1
  if (model || (models.length === 0 && gatewayBaseUrl)) {
    const existing = idx >= 0 ? models[idx] : {}
    const entry = {
      displayName: existing.displayName ?? 'IHUI',
      model: existing.model ?? model,
      provider: existing.provider ?? 'generic-chat-completion-api',
      maxOutputTokens: existing.maxOutputTokens ?? 8192,
      ...existing,
    }
    if (gatewayBaseUrl) entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    if (apiKey) entry.apiKey = apiKey
    if (idx >= 0) models[idx] = entry
    else if (model) models.push(entry)
    if (models.length > 0) nextObj.customModels = models
    if (model) {
      nextObj.sessionDefaultSettings = {
        ...(nextObj.sessionDefaultSettings || {}),
        model: `custom:${model}`,
      }
    }
  }
  if (JSON.stringify(nextObj) === original) return text
  let out = setJsonPath(text, ['customModels'], nextObj.customModels)
  if (nextObj.sessionDefaultSettings)
    out = setJsonPath(out, ['sessionDefaultSettings'], nextObj.sessionDefaultSettings)
  return out
}

/**
 * Pi(2026-12-20 增):~/.pi/agent/models.json。
 * 官方文档:providers.<id> { name, baseUrl, apiKey, api:'openai-completions', headers?, models:[{ id, name, contextWindow, maxTokens, input }] }。
 */
function applyPi(text, { gatewayBaseUrl, apiKey, model, fast }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  if (
    !nextObj.providers ||
    typeof nextObj.providers !== 'object' ||
    Array.isArray(nextObj.providers)
  )
    nextObj.providers = {}
  if (!nextObj.$schema) nextObj.$schema = 'https://pi.dev/schemas/models.schema.json'
  const existing =
    nextObj.providers.ihui && typeof nextObj.providers.ihui === 'object'
      ? nextObj.providers.ihui
      : null
  if (!existing && !gatewayBaseUrl && !model) return text
  const entry = { ...(existing || {}), name: existing?.name ?? 'IHUI' }
  if (gatewayBaseUrl) {
    entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    entry.api = 'openai-completions'
  }
  if (apiKey) entry.apiKey = apiKey
  if (model) {
    const models = Array.isArray(existing?.models) ? existing.models.slice() : []
    if (!models.some((m) => m && typeof m === 'object' && m.id === model)) {
      models.push({
        id: model,
        name: model,
        contextWindow: 128000,
        maxTokens: 16384,
        input: ['text'],
      })
    }
    entry.models = models
  }
  if (fast === true) entry.headers = { ...(existing?.headers || {}), [FAST_HEADER_NAME]: '1' }
  else if (fast === false && existing?.headers && typeof existing.headers === 'object') {
    const headers = {}
    for (const [k, v] of Object.entries(existing.headers)) {
      if (k.toLowerCase() !== FAST_HEADER_NAME.toLowerCase()) headers[k] = v
    }
    if (Object.keys(headers).length > 0) entry.headers = headers
    else delete entry.headers
  }
  nextObj.providers.ihui = entry
  if (JSON.stringify(nextObj) === original) return text
  let out = text
  if (!rawObj.$schema) out = setJsonPath(out, ['$schema'], nextObj.$schema)
  return setJsonPath(out, ['providers'], nextObj.providers)
}

/**
 * MiniMax Code(2026-12-20 增):~/.minimax/config.yaml。
 * 官方配置:custom_provider.<name> { name, kind:custom, enabled, api, options.baseURL/apiKey, models.<模型>.{name,enabled} };
 * defaultModel = "custom_provider:<name>/<模型>"。整块重建 custom_provider.ihui,保留其它 provider 与顶层键。
 */
function applyMinimax(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  let targetModel = model
  if (!targetModel) {
    const def = getYamlScalar(out, 'defaultModel') || ''
    if (def.startsWith('custom_provider:ihui/'))
      targetModel = def.slice('custom_provider:ihui/'.length)
  }
  if (!targetModel) return text
  const prevBase = getYamlPathScalar(out, ['custom_provider', 'ihui', 'options', 'baseURL'])
  const prevKey = getYamlPathScalar(out, ['custom_provider', 'ihui', 'options', 'apiKey'])
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prevBase
  const key = apiKey || prevKey || ''
  out = upsertYamlBlock(
    out,
    ['custom_provider', 'ihui'],
    [
      'ihui:',
      '  name: "IHUI"',
      '  kind: custom',
      '  enabled: true',
      '  api: openai-completions',
      '  options:',
      `    baseURL: ${JSON.stringify(root || '')}`,
      `    apiKey: ${JSON.stringify(key)}`,
      '  models:',
      `    ${JSON.stringify(targetModel)}:`,
      `      name: ${JSON.stringify(targetModel)}`,
      '      enabled: true',
    ],
  )
  out = setYamlScalar(out, 'defaultModel', `custom_provider:ihui/${targetModel}`)
  return out
}

/**
 * DeepSeek Harness(2026-12-20 增):$DSH_HOME|~/.dsh/settings.yaml。
 * 官方配置:agent-default-model.{provider,model};llm-pi-ai.providers.<id>.{displayName,apiKeyEnv,api,baseURL,models:[{id}]}。
 * 官方以 apiKeyEnv 引用环境变量,不把 Key 写进 settings.yaml,故写 IHUI_API_KEY 并在 notes 提示导出。
 */
function applyDeepseekHarness(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  let targetModel = model
  if (!targetModel) {
    const provider = getYamlMappingScalar(out, 'agent-default-model', 'provider')
    const current = getYamlMappingScalar(out, 'agent-default-model', 'model')
    if (provider === 'ihui' && current) targetModel = current
  }
  if (!targetModel) return text
  const prevBase = getYamlPathScalar(out, ['llm-pi-ai', 'providers', 'ihui', 'baseURL'])
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prevBase
  out = setYamlMappingScalar(out, 'agent-default-model', 'provider', 'ihui')
  out = setYamlMappingScalar(out, 'agent-default-model', 'model', targetModel)
  out = upsertYamlBlock(
    out,
    ['llm-pi-ai', 'providers', 'ihui'],
    [
      'ihui:',
      '  displayName: "IHUI"',
      '  apiKeyEnv: "IHUI_API_KEY"',
      '  api: openai-completions',
      `  baseURL: ${JSON.stringify(root || '')}`,
      '  models:',
      `    - id: ${JSON.stringify(targetModel)}`,
    ],
  )
  return out
}

/**
 * Qoder / Qoder CN(2026-12-20 增):settings.json。
 * 官方配置:modelConfigs.customModels[] 每项 { key, displayName, provider:'custom', model, baseURL, apiKey, format, maxInputTokens };
 * model.name 选当前对话模型。Qoder 对重复自定义模型会拒绝,故按 key=模型 去重更新,保留其它自定义模型与顶层键。
 */
function applyQoder(text, { gatewayBaseUrl, apiKey, model }) {
  if (!model) return text
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const original = JSON.stringify(rawObj)
  const nextObj = JSON.parse(JSON.stringify(rawObj))
  const modelConfigs =
    nextObj.modelConfigs && typeof nextObj.modelConfigs === 'object'
      ? { ...nextObj.modelConfigs }
      : {}
  const models = Array.isArray(modelConfigs.customModels) ? modelConfigs.customModels.slice() : []
  const idx = models.findIndex((m) => m && typeof m === 'object' && m.key === model)
  const prev = idx >= 0 ? models[idx] : {}
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prev.baseURL
  const entry = {
    key: model,
    displayName: prev.displayName || model,
    provider: 'custom',
    model,
    baseURL: root,
    apiKey: apiKey || prev.apiKey || '',
    format: 'openai',
    maxInputTokens: prev.maxInputTokens ?? 128000,
  }
  if (idx >= 0) models[idx] = entry
  else models.push(entry)
  modelConfigs.customModels = models
  nextObj.modelConfigs = modelConfigs
  nextObj.model = {
    ...(nextObj.model && typeof nextObj.model === 'object' ? nextObj.model : {}),
    name: model,
  }
  if (JSON.stringify(nextObj) === original) return text
  let out = setJsonPath(text, ['modelConfigs'], modelConfigs)
  out = setJsonPath(out, ['model'], nextObj.model)
  return out
}

/** 找 Continue config.yaml 的 models: 块里 name 为 IHUI 的列表项范围(行号 start..end),找不到返回 null。 */
function findContinueEntryRange(lines) {
  let modelsIdx = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (/^models\s*:\s*(?:#.*)?$/.test(lines[i])) {
      modelsIdx = i
      break
    }
  }
  if (modelsIdx < 0) return null
  let blockEnd = lines.length
  for (let i = modelsIdx + 1; i < lines.length; i += 1) {
    if (/^\S/.test(lines[i]) && !/^\s*#/.test(lines[i])) {
      blockEnd = i
      break
    }
  }
  let itemStart = -1
  let itemIndent = 0
  for (let i = modelsIdx + 1; i < blockEnd; i += 1) {
    const line = lines[i]
    const m = /^(\s*)-\s/.exec(line)
    if (m) {
      if (itemStart >= 0 && itemIndent >= 0) {
        const chunk = lines.slice(itemStart, i).join('\n')
        if (/^[\s-]*name\s*:\s*["']?IHUI["']?\s*$/m.test(chunk))
          return { start: itemStart, end: i, modelsIdx, blockEnd }
      }
      itemStart = i
      itemIndent = m[1].length
    }
  }
  if (itemStart >= 0) {
    const chunk = lines.slice(itemStart, blockEnd).join('\n')
    if (/^[\s-]*name\s*:\s*["']?IHUI["']?\s*$/m.test(chunk))
      return { start: itemStart, end: blockEnd, modelsIdx, blockEnd }
  }
  return null
}

function readContinueFields(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const range = findContinueEntryRange(lines)
  if (!range) return {}
  const chunk = lines.slice(range.start, range.end).join('\n')
  const pick = (key) => {
    const m = new RegExp(`^\\s*${key}\\s*:\\s*(.*)$`, 'm').exec(chunk)
    if (!m) return null
    let v = m[1].trim()
    if (v.startsWith('"')) {
      try {
        return JSON.parse(v)
      } catch {
        return v.slice(1).replace(/"$/, '')
      }
    }
    if (v.startsWith("'")) return v.slice(1).replace(/'$/, '')
    return v
  }
  return {
    model: pick('model'),
    baseUrl: pick('apiBase'),
    apiKey: pick('apiKey'),
    fast: /X-IHUI-Fast-Mode\s*:\s*["']?1["']?/.test(chunk),
  }
}

/**
 * Continue(2026-12-20 增):~/.continue/config.yaml。
 * 官方配置:models[] 每项 { name, provider:'openai', model, apiBase, apiKey, roles:[chat,edit,apply], capabilities:[tool_use] };
 * 只替换/追加 name:"IHUI" 这一项,保留其它模型与顶层键;fast 写 requestOptions.headers.X-IHUI-Fast-Mode。
 */
function applyContinue(text, { gatewayBaseUrl, apiKey, model, fast }) {
  if (!model) return text
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const prev = readContinueFields(rawText)
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prev.baseUrl
  const key = apiKey || prev.apiKey || ''
  const entryLines = [
    `  - name: "IHUI"`,
    `    provider: "openai"`,
    `    model: ${JSON.stringify(model)}`,
    `    apiBase: ${JSON.stringify(root || '')}`,
    `    apiKey: ${JSON.stringify(key)}`,
    `    roles: [chat, edit, apply]`,
    `    capabilities: [tool_use]`,
  ]
  if (fast === true) {
    entryLines.push('    requestOptions:', '      headers:', '        X-IHUI-Fast-Mode: "1"')
  }
  const range = findContinueEntryRange(lines)
  if (range) {
    // 现有条目缩进沿用原样（常见为 0/2 空格，统一补到 2 空格更稳）
    lines.splice(range.start, range.end - range.start, ...entryLines)
    return `${lines.join(eol)}${eol}`
  }
  // 找 models: 块末尾插入
  let modelsIdx = lines.findIndex((l) => /^models\s*:\s*(?:#.*)?$/.test(l))
  if (modelsIdx >= 0) {
    let blockEnd = lines.length
    for (let i = modelsIdx + 1; i < lines.length; i += 1) {
      if (/^\S/.test(lines[i]) && !/^\s*#/.test(lines[i])) {
        blockEnd = i
        break
      }
    }
    while (blockEnd > modelsIdx + 1 && lines[blockEnd - 1].trim() === '') blockEnd -= 1
    lines.splice(blockEnd, 0, ...entryLines)
    return `${lines.join(eol)}${eol}`
  }
  // 没有 models: 块:空文件先补 header
  if (!lines.some((l) => /^name\s*:/.test(l)))
    lines.unshift('name: "IHUI"', 'version: 1.0.0', 'schema: v1')
  lines.push('models:', ...entryLines)
  return `${lines.join(eol)}${eol}`
}

/**
 * Grok Build CLI(2026-12-20 增):~/.grok/config.toml。
 * 官方配置:[model.<key>] { model, base_url, api_key, api_backend:'chat_completions', name } + [models].default=<key>。
 */
function applyGrokBuild(text, { gatewayBaseUrl, apiKey, model }) {
  if (!model) return text
  let out = text
  const root = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    : getTomlValue(out, 'model.ihui', 'base_url')
  out = setTomlValue(out, 'model.ihui', 'model', model)
  out = setTomlValue(out, 'model.ihui', 'name', model)
  if (root) out = setTomlValue(out, 'model.ihui', 'base_url', root)
  if (apiKey) out = setTomlValue(out, 'model.ihui', 'api_key', apiKey)
  out = setTomlValue(out, 'model.ihui', 'api_backend', 'chat_completions')
  out = setTomlValue(out, 'models', 'default', 'ihui')
  return out
}

/**
 * VS Code / Insiders / VSCodium(2026-12-20 增):User/chatLanguageModels.json 顶层数组。
 * 官方 Model configuration:每项 { name, vendor:'customendpoint', apiKey, apiType:'chat-completions', models[] };
 * 模型项 { id, name, url:<根>/v1/chat/completions, toolCalling:true, vision, maxInputTokens, maxOutputTokens, requestHeaders? }。
 * 保留其它 provider 组;IHUI 组内保留其它模型;fast 写模型级 requestHeaders.X-IHUI-Fast-Mode。
 */
function applyVsCodeChatModels(text, { gatewayBaseUrl, apiKey, model, fast }) {
  if (!model) return text
  const rawArr = text.trim() ? JSON.parse(text) : []
  if (!Array.isArray(rawArr)) throw new Error('chatLanguageModels.json 顶层应是数组')
  const original = JSON.stringify(rawArr)
  const arr = rawArr.map((g) => (g && typeof g === 'object' ? { ...g } : g))
  let group = arr.find((g) => g && typeof g === 'object' && g.name === 'IHUI')
  if (!group) {
    group = {
      name: 'IHUI',
      vendor: 'customendpoint',
      apiKey: '',
      apiType: 'chat-completions',
      models: [],
    }
    arr.push(group)
  }
  group.vendor = 'customendpoint'
  group.apiType = 'chat-completions'
  if (gatewayBaseUrl || apiKey) group.apiKey = apiKey || group.apiKey || ''
  const models = Array.isArray(group.models) ? group.models.slice() : []
  const idx = models.findIndex((m) => m && typeof m === 'object' && m.id === model)
  const prev = idx >= 0 ? models[idx] : {}
  const url = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl)}/v1/chat/completions`
    : prev.url || ''
  const entry = {
    ...prev,
    id: model,
    name: prev.name || model,
    url,
    toolCalling: true,
    vision: prev.vision ?? false,
    maxInputTokens: prev.maxInputTokens ?? 128000,
    maxOutputTokens: prev.maxOutputTokens ?? 16384,
  }
  if (fast === true)
    entry.requestHeaders = { ...(prev.requestHeaders || {}), [FAST_HEADER_NAME]: '1' }
  else if (fast === false && prev.requestHeaders && typeof prev.requestHeaders === 'object') {
    const headers = {}
    for (const [k, v] of Object.entries(prev.requestHeaders)) {
      if (k.toLowerCase() !== FAST_HEADER_NAME.toLowerCase()) headers[k] = v
    }
    if (Object.keys(headers).length > 0) entry.requestHeaders = headers
    else delete entry.requestHeaders
  }
  if (idx >= 0) models[idx] = entry
  else models.push(entry)
  group.models = models
  if (JSON.stringify(arr) === original) return text
  return `${JSON.stringify(arr, null, 2)}\n`
}

/** 找 TOML 数组表块(如 [[providers]] 中含 name="ihui" 的块),返回行范围列表。 */
function findTomlArrayBlocks(lines, header, field, value) {
  const ranges = []
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() !== header) continue
    let end = lines.length
    for (let j = i + 1; j < lines.length; j += 1) {
      if (/^\s*\[/.test(lines[j])) {
        end = j
        break
      }
    }
    const chunk = lines.slice(i, end).join('\n')
    const re = new RegExp(`^\\s*${field}\\s*=\\s*"${value}"\\s*$`, 'm')
    if (re.test(chunk)) ranges.push({ start: i, end })
  }
  return ranges
}

function parseMistralBlocks(raw) {
  const lines = String(raw ?? '').split(/\r?\n/)
  const chunkOf = (header, field, value) => {
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].trim() !== header) continue
      let end = lines.length
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^\s*\[/.test(lines[j])) {
          end = j
          break
        }
      }
      const chunk = lines.slice(i, end).join('\n')
      if (new RegExp(`^\\s*${field}\\s*=\\s*"${value}"\\s*$`, 'm').test(chunk)) return chunk
    }
    return null
  }
  const provider = chunkOf('[[providers]]', 'name', 'ihui')
  const modelBlock = chunkOf('[[models]]', 'provider', 'ihui')
  const pick = (chunk, key) => {
    if (!chunk) return null
    const m = new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"\\s*$`, 'm').exec(chunk)
    return m ? m[1] : null
  }
  return {
    baseUrl: pick(provider, 'api_base'),
    model: pick(modelBlock, 'name'),
    activeModel: getTomlValue(raw, '', 'active_model'),
  }
}

/**
 * Mistral Vibe(2026-12-20 增):~/.vibe/config.toml。
 * 官方配置:[[providers]] { name, api_base, api_key_env_var, api_style:'openai', backend:'generic' };
 * [[models]] { name, provider }; active_model = 模型名。Key 走环境变量(固定 IHUI_API_KEY),不落盘。
 */
function applyMistralVibe(text, { gatewayBaseUrl, apiKey, model }) {
  if (!model) return text
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const prev = parseMistralBlocks(rawText)
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prev.baseUrl || ''
  const ranges = [
    ...findTomlArrayBlocks(lines, '[[providers]]', 'name', 'ihui'),
    ...findTomlArrayBlocks(lines, '[[models]]', 'provider', 'ihui'),
  ].sort((a, b) => b.start - a.start)
  for (const r of ranges) lines.splice(r.start, r.end - r.start)
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
  if (lines.length > 0) lines.push('')
  lines.push(
    '[[providers]]',
    'name = "ihui"',
    `api_base = ${JSON.stringify(root)}`,
    'api_key_env_var = "IHUI_API_KEY"',
    'api_style = "openai"',
    'backend = "generic"',
    '',
    '[[models]]',
    `name = ${JSON.stringify(model)}`,
    'provider = "ihui"',
  )
  let out = `${lines.join(eol)}${eol}`
  out = setTomlValue(out, '', 'active_model', model)
  return out
}

/**
 * OpenClaw(2026-12-20 增,第 33 家):~/.openclaw/openclaw.json。
 * 官方配置:models.providers.<id> = { baseUrl, apiKey, api:'openai-completions', models:[{id,name,...}] };
 * agents.defaults.model.primary = "ihui/<模型>"。
 */
function applyOpenclaw(text, { gatewayBaseUrl, apiKey, model, fast }) {
  let out = text
  const existing = getJsonPath(out, ['models', 'providers', 'ihui'])
  const prov =
    existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : null
  if (!prov && !gatewayBaseUrl && !apiKey && !model) return text
  const entry = prov ? { ...prov } : { name: 'IHUI' }
  if (gatewayBaseUrl) {
    entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    entry.api = 'openai-completions'
  }
  if (apiKey) entry.apiKey = apiKey
  if (model) {
    const list = Array.isArray(entry.models) ? entry.models.slice() : []
    if (!list.some((m) => m && typeof m === 'object' && m.id === model)) {
      list.push({ id: model, name: model, contextWindow: 128000, maxTokens: 16384 })
    }
    entry.models = list
  }
  if (fast === true) {
    entry.headers = {
      ...(entry.headers && typeof entry.headers === 'object' ? entry.headers : {}),
      [FAST_HEADER_NAME]: '1',
    }
  } else if (fast === false && entry.headers && typeof entry.headers === 'object') {
    const headers = {}
    for (const [k, v] of Object.entries(entry.headers)) {
      if (k.toLowerCase() !== FAST_HEADER_NAME.toLowerCase()) headers[k] = v
    }
    if (Object.keys(headers).length > 0) entry.headers = headers
    else delete entry.headers
  }
  if (JSON.stringify(existing) !== JSON.stringify(entry))
    out = setJsonPath(out, ['models', 'providers', 'ihui'], entry)
  if (model) {
    const pick = `ihui/${model}`
    if (getJsonPath(out, ['agents', 'defaults', 'model', 'primary']) !== pick) {
      out = setJsonPath(out, ['agents', 'defaults', 'model', 'primary'], pick)
    }
  }
  return out
}

/** Cursor CLI(2026-12-20 增,第 36 家):~/.cursor/cli-config.json 只管理默认 model 字段,其它设置保留。 */
function applyCursorCli(text, { model }) {
  if (!model) return text
  if (getJsonPath(text, ['model']) === model) return text
  return setJsonPath(text, ['model'], model)
}

/**
 * StepCode(2026-12-20 增,第 37 家):~/.stepcode/config.toml 顶层 defaultProvider / defaultModel;
 * 模型目录写在同目录 models.json(Pi provider 格式,复用 applyPi)。
 */
function applyStepCodeToml(text, { model }) {
  if (!model) return text
  let out = text
  out = setTomlValue(out, '', 'defaultProvider', 'ihui')
  out = setTomlValue(out, '', 'defaultModel', model)
  return out
}

/** Pi 系 Agent(OmO / Prime Agent / mu / Feynman)的 settings.json:只写 defaultProvider / defaultModel。 */
function applyPiSettings(text, { model }) {
  if (!model) return text
  let out = text
  if (getJsonPath(out, ['defaultProvider']) !== 'ihui')
    out = setJsonPath(out, ['defaultProvider'], 'ihui')
  if (getJsonPath(out, ['defaultModel']) !== model) out = setJsonPath(out, ['defaultModel'], model)
  return out
}

/**
 * MothX(2026-12-20 增,第 38 家):~/.mothx/settings.json。
 * providers.<id> = { api:'openai-chat', thinkingFormat:'openai', baseURL, apiKey, models } + 顶层 defaultProvider / defaultModel。
 */
function applyMothx(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  const existing = getJsonPath(out, ['providers', 'ihui'])
  const hasProv = existing && typeof existing === 'object' && !Array.isArray(existing)
  if (gatewayBaseUrl || apiKey || model) {
    const entry = hasProv ? { ...existing } : {}
    if (gatewayBaseUrl) {
      entry.api = entry.api ?? 'openai-chat'
      entry.thinkingFormat = entry.thinkingFormat ?? 'openai'
      entry.baseURL = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    }
    if (apiKey) entry.apiKey = apiKey
    if (model) {
      const models =
        entry.models && typeof entry.models === 'object' && !Array.isArray(entry.models)
          ? { ...entry.models }
          : {}
      if (!Object.prototype.hasOwnProperty.call(models, model)) models[model] = {}
      entry.models = models
    }
    if (JSON.stringify(existing) !== JSON.stringify(entry))
      out = setJsonPath(out, ['providers', 'ihui'], entry)
  }
  if (model) {
    if (getJsonPath(out, ['defaultProvider']) !== 'ihui')
      out = setJsonPath(out, ['defaultProvider'], 'ihui')
    if (getJsonPath(out, ['defaultModel']) !== model)
      out = setJsonPath(out, ['defaultModel'], model)
  }
  return out
}

/**
 * PenguinHarness(2026-12-20 增,第 39 家):~/.penguin/data/<project>/.project_config.toml。
 * [providers.ihui] type="openai-responses" + base_url + api_key;[[models]] provider="ihui";顶层 default_model。
 */
function applyPenguinHarness(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  if (gatewayBaseUrl) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai-responses')
    out = setTomlValue(
      out,
      'providers.ihui',
      'base_url',
      `${stripTrailingSlash(gatewayBaseUrl)}/v1`,
    )
  } else if (apiKey) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai-responses')
  }
  if (apiKey) out = setTomlValue(out, 'providers.ihui', 'api_key', apiKey)
  if (model) {
    const eol = out.includes('\r\n') ? '\r\n' : '\n'
    const lines = out === '' ? [] : out.split(/\r?\n/)
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
    const ranges = findTomlArrayBlocks(lines, '[[models]]', 'provider', 'ihui')
    for (const r of ranges.sort((a, b) => b.start - a.start)) lines.splice(r.start, r.end - r.start)
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
    if (lines.length > 0) lines.push('')
    lines.push('[[models]]', 'provider = "ihui"', `model = ${JSON.stringify(model)}`)
    out = `${lines.join(eol)}${eol}`
    out = setTomlValue(out, '', 'default_model', model)
  }
  return out
}

/**
 * jcode(2026-12-20 增,第 44 家):~/.jcode/config.toml。
 * [providers.ihui] type="openai-compatible" + base_url + api_key;[provider] default_provider / default_model。
 */
function applyJcode(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  if (gatewayBaseUrl) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai-compatible')
    out = setTomlValue(
      out,
      'providers.ihui',
      'base_url',
      `${stripTrailingSlash(gatewayBaseUrl)}/v1`,
    )
  } else if (apiKey) {
    out = setTomlValue(out, 'providers.ihui', 'type', 'openai-compatible')
  }
  if (apiKey) out = setTomlValue(out, 'providers.ihui', 'api_key', apiKey)
  if (model) {
    out = setTomlValue(out, 'provider', 'default_provider', 'ihui')
    out = setTomlValue(out, 'provider', 'default_model', model)
  }
  return out
}

/**
 * Bub(2026-12-20 增,第 46 家):$BUB_HOME|~/.bub/config.yml。
 * providers.ihui = { type:'openai', api_base:<网关根>/v1, api_key };顶层 model = "ihui:<模型>"。
 */
function applyBub(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  const prevBase = getYamlPathScalar(out, ['providers', 'ihui', 'api_base'])
  const prevKey = getYamlPathScalar(out, ['providers', 'ihui', 'api_key'])
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prevBase || ''
  const key = apiKey || prevKey || ''
  if (root || key) {
    out = upsertYamlBlock(
      out,
      ['providers', 'ihui'],
      [
        'ihui:',
        '  type: openai',
        `  api_base: ${JSON.stringify(root)}`,
        `  api_key: ${JSON.stringify(key)}`,
      ],
    )
  }
  if (model) out = setYamlScalar(out, 'model', `ihui:${model}`)
  return out
}

/**
 * oi(2026-12-20 增,第 47 家):~/.config/oi/config.json。
 * providers.ihui = { name:'IHUI', api:'openai-completions', base_url:<网关根>/v1, models:{ <模型>:{ name, context, max_output } } };
 * 顶层 model = "ihui/<模型>"。oi 拒绝配置文件里的明文 api_key(本机回环网关自动带 Bearer local)。
 */
function applyOi(text, { gatewayBaseUrl, model }) {
  let out = text
  const existing = getJsonPath(out, ['providers', 'ihui'])
  const hasProv = existing && typeof existing === 'object' && !Array.isArray(existing)
  if (!hasProv && !gatewayBaseUrl && !model) return text
  if (gatewayBaseUrl || model) {
    const entry = hasProv ? { ...existing } : { name: 'IHUI', api: 'openai-completions' }
    if (!entry.name) entry.name = 'IHUI'
    if (gatewayBaseUrl) {
      entry.api = entry.api || 'openai-completions'
      entry.base_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    }
    if (model) {
      const models =
        entry.models && typeof entry.models === 'object' && !Array.isArray(entry.models)
          ? { ...entry.models }
          : {}
      if (!Object.prototype.hasOwnProperty.call(models, model)) {
        models[model] = { name: model, context: 128000, max_output: 16384 }
      }
      entry.models = models
    }
    if (hasProv || gatewayBaseUrl) {
      if (JSON.stringify(existing) !== JSON.stringify(entry))
        out = setJsonPath(out, ['providers', 'ihui'], entry)
    }
  }
  if (model) {
    const pick = `ihui/${model}`
    if (getJsonPath(out, ['model']) !== pick) out = setJsonPath(out, ['model'], pick)
  }
  return out
}

/**
 * fx(2026-12-20 增,第 48 家):~/.fx/settings.json。
 * providers.ihui = { protocol:'openai-chat-completions', base_url:<网关根>/v1, auth:{type:'none'}, tool_choice_mode:'send', model_metadata:{...} };
 * 顶层 provider='ihui'、models.ihui=<模型>。fx 的 provider 为免 Key 形态(auth none)。
 */
function applyFx(text, { gatewayBaseUrl, model }) {
  let out = text
  const existing = getJsonPath(out, ['providers', 'ihui'])
  const hasProv = existing && typeof existing === 'object' && !Array.isArray(existing)
  if (!hasProv && !gatewayBaseUrl && !model) return text
  const entry = hasProv ? { ...existing } : {}
  let entryDirty = false
  if (gatewayBaseUrl) {
    entry.protocol = 'openai-chat-completions'
    entry.base_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    entry.auth = { type: 'none' }
    if (entry.tool_choice_mode !== 'omit') entry.tool_choice_mode = 'send'
    entryDirty = true
  }
  if (model) {
    const meta =
      entry.model_metadata &&
      typeof entry.model_metadata === 'object' &&
      !Array.isArray(entry.model_metadata)
        ? { ...entry.model_metadata }
        : {}
    if (!meta[model]) {
      meta[model] = {
        supports_tool_use: true,
        supports_vision: false,
        context_window: 128000,
        max_output_tokens: 16384,
      }
      entry.model_metadata = meta
      entryDirty = true
    }
  }
  if (
    entryDirty &&
    (hasProv || gatewayBaseUrl) &&
    JSON.stringify(existing) !== JSON.stringify(entry)
  ) {
    out = setJsonPath(out, ['providers', 'ihui'], entry)
  }
  if (model) {
    if (getJsonPath(out, ['provider']) !== 'ihui') out = setJsonPath(out, ['provider'], 'ihui')
    if (getJsonPath(out, ['models', 'ihui']) !== model)
      out = setJsonPath(out, ['models', 'ihui'], model)
  }
  return out
}

/** omp 的 config.yml:modelRoles.default = "ihui/<模型>"(保留其它角色与字段)。 */
function applyOmpConfig(text, { model }) {
  if (!model) return text == null ? '' : String(text)
  return setYamlMappingScalar(text, 'modelRoles', 'default', `ihui/${model}`)
}

/** omp 的 models.yml:整块重建 providers.ihui(Pi 同构 provider 结构 + fast 头)。 */
function applyOmpModels(text, { gatewayBaseUrl, apiKey, model, fast }) {
  const out = text == null ? '' : String(text)
  if (!model) return out
  const prevBase = getYamlPathScalar(out, ['providers', 'ihui', 'baseUrl'])
  const prevKey = getYamlPathScalar(out, ['providers', 'ihui', 'apiKey'])
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prevBase || ''
  const key = apiKey || prevKey || ''
  const lines = ['ihui:', `  baseUrl: ${JSON.stringify(root)}`, '  api: openai-completions']
  if (key) lines.push(`  apiKey: ${JSON.stringify(key)}`)
  lines.push(
    '  models:',
    `    - id: ${JSON.stringify(model)}`,
    `      name: ${JSON.stringify(model)}`,
    '      contextWindow: 128000',
    '      maxTokens: 16384',
    '      input:',
    '        - text',
  )
  if (fast === true) {
    lines.push('  headers:', `    ${FAST_HEADER_NAME}: "1"`)
  }
  return upsertYamlBlock(out, ['providers', 'ihui'], lines)
}

/**
 * nanobot(2026-12-20 增,第 50 家):~/.nanobot/config.json。
 * providers.ihui = { apiBase:<网关根>/v1, apiKey, extraHeaders:{ 'User-Agent':'nanobot' } };
 * agents.defaults.provider='ihui'、model='ihui/<模型>'、contextWindowTokens=128000。
 */
function applyNanobot(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl || apiKey) {
    const existing = getJsonPath(out, ['providers', 'ihui'])
    const prev =
      existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}
    const prevHeaders =
      prev.extraHeaders &&
      typeof prev.extraHeaders === 'object' &&
      !Array.isArray(prev.extraHeaders)
        ? prev.extraHeaders
        : {}
    const entry = { ...prev, extraHeaders: { ...prevHeaders, 'User-Agent': 'nanobot' } }
    if (gatewayBaseUrl) entry.apiBase = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    if (apiKey) entry.apiKey = apiKey
    if (JSON.stringify(existing) !== JSON.stringify(entry))
      out = setJsonPath(out, ['providers', 'ihui'], entry)
  }
  if (model) {
    if (getJsonPath(out, ['agents', 'defaults', 'provider']) !== 'ihui')
      out = setJsonPath(out, ['agents', 'defaults', 'provider'], 'ihui')
    const pick = `ihui/${model}`
    if (getJsonPath(out, ['agents', 'defaults', 'model']) !== pick)
      out = setJsonPath(out, ['agents', 'defaults', 'model'], pick)
    if (getJsonPath(out, ['agents', 'defaults', 'contextWindowTokens']) !== 128000) {
      out = setJsonPath(out, ['agents', 'defaults', 'contextWindowTokens'], 128000)
    }
  }
  return out
}

/**
 * Paimon(2026-12-20 增,第 51 家):$PAIMON_CONFIG_HOME|~/.config/paimon/config.json。
 * model='litellm:<模型>';providers.litellm={ api_base:<网关根>/v1, api_key };compaction.context_window=128000。
 */
function applyPaimon(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  if (gatewayBaseUrl || apiKey) {
    const existing = getJsonPath(out, ['providers', 'litellm'])
    const prev =
      existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}
    const entry = { ...prev }
    if (gatewayBaseUrl) entry.api_base = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    if (apiKey) entry.api_key = apiKey
    if (JSON.stringify(existing) !== JSON.stringify(entry))
      out = setJsonPath(out, ['providers', 'litellm'], entry)
  }
  if (model) {
    const pick = `litellm:${model}`
    if (getJsonPath(out, ['model']) !== pick) out = setJsonPath(out, ['model'], pick)
    if (getJsonPath(out, ['compaction', 'context_window']) !== 128000) {
      out = setJsonPath(out, ['compaction', 'context_window'], 128000)
    }
  }
  return out
}

/**
 * Zoo Code(2026-12-20 增):VS Code 的 settings.json 设置 zoo-code.autoImportSettingsPath 指向
 * globalStorage/zoocodeorganization.zoo-code/settings/magpie-import.json;导入文件写 providerProfiles
 * { currentApiConfigName:'ihui', apiConfigs.ihui:{ id, apiProvider:'openai', openAiBaseUrl, openAiApiKey, openAiModelId, ... } }。
 */
function resolveZooCodePaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let dir = env.VSCODE_USER_DIR
  if (!dir) {
    const realHome = resolveAgentHome(env)
    const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
    if (!isolated && process.platform === 'win32' && env.APPDATA)
      dir = join(env.APPDATA, 'Code', 'User')
    else if (!isolated && process.platform === 'darwin')
      dir = join(base, 'Library', 'Application Support', 'Code', 'User')
    else dir = join(base, '.config', 'Code', 'User')
  }
  return {
    settings: join(dir, 'settings.json'),
    importFile: join(
      dir,
      'globalStorage',
      'zoocodeorganization.zoo-code',
      'settings',
      'magpie-import.json',
    ),
  }
}

function readZooCodeCombinedRaw(home, env) {
  const paths = resolveZooCodePaths({ home, env })
  const settingsText = readIfExists(paths.settings)
  const importText = readIfExists(paths.importFile)
  if (!settingsText.trim() && !importText.trim()) return ''
  const settingsObj = settingsText.trim() ? JSON.parse(settingsText) : {}
  const importObj = importText.trim() ? JSON.parse(importText) : null
  return JSON.stringify({ settings: settingsObj, import: importObj })
}

function applyZooCodeImport(text, { gatewayBaseUrl, apiKey, model }) {
  if (!model) return text == null ? '' : String(text)
  const existing = text.trim() ? JSON.parse(text) : {}
  const prev = existing?.providerProfiles?.apiConfigs?.ihui
  const prevProf = prev && typeof prev === 'object' ? prev : {}
  const prevBase = typeof prevProf.openAiBaseUrl === 'string' ? prevProf.openAiBaseUrl : ''
  const prevKey = typeof prevProf.openAiApiKey === 'string' ? prevProf.openAiApiKey : ''
  const entry = {
    ...prevProf,
    id: 'ihui',
    apiProvider: 'openai',
    openAiBaseUrl: gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prevBase,
    openAiApiKey: apiKey || prevKey,
    openAiModelId: model,
    openAiStreamingEnabled: true,
    openAiCustomModelInfo: {
      contextWindow: 128000,
      maxTokens: 16384,
      supportsPromptCache: false,
      supportsImages: false,
      supportsReasoningEffort: false,
      ...(prevProf.openAiCustomModelInfo && typeof prevProf.openAiCustomModelInfo === 'object'
        ? prevProf.openAiCustomModelInfo
        : {}),
    },
  }
  const next = {
    ...existing,
    providerProfiles: {
      ...(existing.providerProfiles && typeof existing.providerProfiles === 'object'
        ? existing.providerProfiles
        : {}),
      currentApiConfigName: 'ihui',
      apiConfigs: {
        ...(existing?.providerProfiles?.apiConfigs &&
        typeof existing.providerProfiles.apiConfigs === 'object'
          ? existing.providerProfiles.apiConfigs
          : {}),
        ihui: entry,
      },
    },
  }
  if (JSON.stringify(existing) === JSON.stringify(next)) return text
  return `${JSON.stringify(next, null, 2)}\n`
}

/**
 * Empryo(2026-12-20 增,第 52 家):~/.empryo/config.json。
 * providers 数组追加 { id:'ihui', name:'IHUI', baseURL:<网关根>/v1, modelsAPI:<网关根>/v1/models, envVar:'IHUI_API_KEY' };
 * defaultModel='ihui/<模型>'。
 */
function applyEmpryo(text, { gatewayBaseUrl, model }) {
  let out = text
  const existing = getJsonPath(out, ['providers'])
  const list = Array.isArray(existing) ? existing.slice() : []
  if (gatewayBaseUrl) {
    const root = stripTrailingSlash(gatewayBaseUrl)
    const idx = list.findIndex((p) => p && typeof p === 'object' && p.id === 'ihui')
    const prev = idx >= 0 && list[idx] && typeof list[idx] === 'object' ? list[idx] : {}
    const entry = {
      ...prev,
      id: 'ihui',
      name: prev.name || 'IHUI',
      baseURL: `${root}/v1`,
      modelsAPI: `${root}/v1/models`,
      envVar: prev.envVar || 'IHUI_API_KEY',
    }
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    if (JSON.stringify(existing) !== JSON.stringify(list))
      out = setJsonPath(out, ['providers'], list)
  }
  if (model) {
    const pick = `ihui/${model}`
    if (getJsonPath(out, ['defaultModel']) !== pick) out = setJsonPath(out, ['defaultModel'], pick)
  }
  return out
}

function resolveAntePaths(home, env) {
  const base = home || resolveAgentHome(env)
  const dir =
    env.ANTE_HOME && String(env.ANTE_HOME).trim() ? env.ANTE_HOME.trim() : join(base, '.ante')
  return { catalog: join(dir, 'catalog.json'), settings: join(dir, 'settings.json') }
}

/** Muse Code(2026-12-20 增,第 54 家):~/.config/muse/settings.json 必须带 schema_version:1。 */
function applyMuse(text, { gatewayBaseUrl, model }) {
  let out = text == null ? '' : String(text)
  if (!model) return out
  if (!out.trim()) out = '{}\n'
  const existing = JSON.parse(out)
  if (existing.schema_version === undefined) out = setJsonPath(out, ['schema_version'], 1)
  if (gatewayBaseUrl) {
    const root = stripTrailingSlash(gatewayBaseUrl)
    const prev =
      existing.endpoint_transport && typeof existing.endpoint_transport === 'object'
        ? existing.endpoint_transport
        : {}
    const transport = { ...prev, base_url: `${root}/v1`, auth: 'none' }
    if (JSON.stringify(existing.endpoint_transport) !== JSON.stringify(transport)) {
      out = setJsonPath(out, ['endpoint_transport'], transport)
    }
  }
  if (getJsonPath(out, ['model']) !== model) out = setJsonPath(out, ['model'], model)
  return out
}

/** Ante(2026-12-20 增,第 55 家):~/.ante/catalog.json + settings.json。 */
function applyAnteCatalog(text, { gatewayBaseUrl, model }) {
  let out = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return out
  if (!out.trim()) out = '{}\n'
  const existing = JSON.parse(out)
  if (gatewayBaseUrl) {
    const root = stripTrailingSlash(gatewayBaseUrl)
    const prevProviders =
      existing.providers && typeof existing.providers === 'object' ? existing.providers : {}
    const prev =
      prevProviders.ihui && typeof prevProviders.ihui === 'object' ? prevProviders.ihui : {}
    const entry = {
      ...prev,
      display_name: prev.display_name || 'IHUI',
      base_url: `${root}/v1`,
      wire_style: 'OpenAiCompatible',
    }
    if (model) {
      const prevModels = Array.isArray(prev.preferred_models) ? prev.preferred_models : []
      const existingModel = prevModels.find((m) => m && m.id === model)
      entry.preferred_models = [
        existingModel || {
          id: model,
          display_name: model,
          context_limit: 128000,
          max_tokens: 16384,
        },
      ]
    }
    if (JSON.stringify(prevProviders.ihui) !== JSON.stringify(entry)) {
      out = setJsonPath(out, ['providers', 'ihui'], entry)
    }
  }
  return out
}

function applyAnteSettings(text, { model }) {
  let out = text == null ? '' : String(text)
  if (!model) return out
  if (!out.trim()) out = '{}\n'
  if (getJsonPath(out, ['provider']) !== 'ihui') out = setJsonPath(out, ['provider'], 'ihui')
  if (getJsonPath(out, ['model']) !== model) out = setJsonPath(out, ['model'], model)
  return out
}

function readAnteCombinedRaw(home, env) {
  const paths = resolveAntePaths(home, env)
  const catalogText = readIfExists(paths.catalog)
  const settingsText = readIfExists(paths.settings)
  if (!catalogText.trim() && !settingsText.trim()) return ''
  return JSON.stringify({
    catalog: catalogText.trim() ? JSON.parse(catalogText) : {},
    settings: settingsText.trim() ? JSON.parse(settingsText) : {},
  })
}

function resolveOpenBotDir(home, env) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (!isolated && process.platform === 'win32')
    return join(env.APPDATA || join(base, 'AppData', 'Roaming'), 'OpenBot')
  if (!isolated && process.platform === 'darwin')
    return join(base, 'Library', 'Application Support', 'OpenBot')
  return join(base, '.config', 'OpenBot')
}

/** AtomCode(2026-12-20 增,第 56 家):~/.atomcode/config.toml(ATOMCODE_HOME)。 */
function applyAtomCode(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return out
  if (gatewayBaseUrl) {
    const root = stripTrailingSlash(gatewayBaseUrl)
    if (getTomlValue(out, 'provider_accounts.ihui', 'provider') !== 'openai-compatible') {
      out = setTomlValue(out, 'provider_accounts.ihui', 'provider', 'openai-compatible')
    }
    if (getTomlValue(out, 'provider_accounts.ihui', 'base_url') !== `${root}/v1`) {
      out = setTomlValue(out, 'provider_accounts.ihui', 'base_url', `${root}/v1`)
    }
    if (apiKey && getTomlValue(out, 'provider_accounts.ihui', 'api_key') !== apiKey) {
      out = setTomlValue(out, 'provider_accounts.ihui', 'api_key', apiKey)
    }
  }
  if (model) {
    const key = `ihui/${model}`
    const section = `models."${key}"`
    if (getTomlValue(out, section, 'account') !== 'ihui')
      out = setTomlValue(out, section, 'account', 'ihui')
    if (getTomlValue(out, section, 'model') !== model)
      out = setTomlValue(out, section, 'model', model)
    if (getTomlValue(out, section, 'context_window') !== 128000)
      out = setTomlValue(out, section, 'context_window', 128000)
    if (getTomlValue(out, section, 'max_tokens') !== 16384)
      out = setTomlValue(out, section, 'max_tokens', 16384)
    if (getTomlValue(out, section, 'supports_vision') !== false)
      out = setTomlValue(out, section, 'supports_vision', false)
    if (getTomlValue(out, '', 'default_provider') !== key)
      out = setTomlValue(out, '', 'default_provider', key)
    if (getTomlValue(out, '', 'default_model') !== key)
      out = setTomlValue(out, '', 'default_model', key)
  }
  return out
}

/** Craft Agents(2026-12-20 增,第 57 家):~/.craft-agent/config.json(CRAFT_CONFIG_DIR)的 llmConnections + defaultLlmConnection。 */
function applyCraftAgents(text, { gatewayBaseUrl, model }) {
  if (!model && !gatewayBaseUrl) return text == null ? '' : String(text)
  const raw = text == null ? '' : String(text)
  let existing
  if (!raw.trim()) {
    existing = { workspaces: [], llmConnections: [] }
  } else {
    try {
      existing = JSON.parse(raw)
    } catch {
      throw new Error('Craft Agents 的 config.json 不是合法 JSON,保持原样不写')
    }
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
      throw new Error('Craft Agents 的 config.json 不是 Craft 能加载的配置,保持原样不写')
    }
  }
  const prevList = Array.isArray(existing.llmConnections) ? existing.llmConnections : []
  const prev = prevList.find(
    (c) => c && typeof c === 'object' && c.slug === 'ihui' && c.providerType === 'pi_compat',
  )
  const others = prevList.filter(
    (c) => !(c && typeof c === 'object' && c.slug === 'ihui' && c.providerType === 'pi_compat'),
  )
  const prevBase = typeof prev?.baseUrl === 'string' ? prev.baseUrl : ''
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || prev?.defaultModel || 'default'
  const entry = {
    ...(prev && typeof prev === 'object' ? prev : {}),
    slug: 'ihui',
    name: prev?.name || 'IHUI',
    providerType: 'pi_compat',
    authType: 'none',
    baseUrl: root ? `${root}/v1` : prevBase,
    customEndpoint: {
      ...(prev?.customEndpoint && typeof prev.customEndpoint === 'object'
        ? prev.customEndpoint
        : {}),
      api: 'openai-completions',
    },
    models: [{ id: ref, name: ref, shortName: ref, provider: 'pi', contextWindow: 128000 }],
    defaultModel: ref,
    modelSelectionMode: 'userDefined3Tier',
    createdAt: typeof prev?.createdAt === 'number' ? prev.createdAt : Date.now(),
  }
  const next = {
    ...existing,
    workspaces: Array.isArray(existing.workspaces) ? existing.workspaces : [],
    llmConnections: [...others, entry],
    defaultLlmConnection: 'ihui',
  }
  if (JSON.stringify(existing) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** OpenBot(2026-12-20 增,第 58 家):用户数据目录 openbot-custom-providers-v1.json(version 必须为 1)。 */
function applyOpenBot(text, { gatewayBaseUrl, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  let existing
  if (raw.trim()) {
    try {
      existing = JSON.parse(raw)
    } catch {
      throw new Error('OpenBot 的 openbot-custom-providers-v1.json 不是合法 JSON,保持原样不写')
    }
    if (
      !existing ||
      typeof existing !== 'object' ||
      Array.isArray(existing) ||
      existing.version !== 1 ||
      !Array.isArray(existing.providers)
    ) {
      throw new Error('OpenBot 的 providers 文件不是 version 1 可读格式,保持原样不写')
    }
  } else {
    existing = { version: 1, providers: [] }
  }
  const list = existing.providers.slice()
  const idx = list.findIndex((p) => p && typeof p === 'object' && p.id === 'ihui')
  const prev = idx >= 0 && list[idx] && typeof list[idx] === 'object' ? list[idx] : {}
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || prev?.models?.[0]?.id || 'default'
  const entry = {
    ...prev,
    id: 'ihui',
    name: prev.name || 'IHUI',
    baseUrl: root ? `${root}/v1` : prev.baseUrl || '',
    models: [
      {
        id: ref,
        name: ref,
        contextWindow: 128000,
        maxOutput: 16384,
        reasoningEfforts: [],
        inputs: [],
      },
    ],
    secret: prev.secret && typeof prev.secret === 'string' ? prev.secret : null,
  }
  if (idx >= 0) list[idx] = entry
  else list.push(entry)
  const next = { ...existing, version: 1, providers: list }
  if (JSON.stringify(existing) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

function resolveDesktopConfigDir(name, home, env) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (!isolated && process.platform === 'win32')
    return join(env.APPDATA || join(base, 'AppData', 'Roaming'), name)
  if (!isolated && process.platform === 'darwin')
    return join(base, 'Library', 'Application Support', name)
  return join(base, '.config', name)
}

/** Mister Morph(2026-12-20 增,第 59 家):~/.morph/config.yaml(MISTER_MORPH_CONFIG)的 llm 段。 */
function applyMorph(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return out
  if (gatewayBaseUrl) {
    const root = stripTrailingSlash(gatewayBaseUrl)
    if (getYamlMappingScalar(out, 'llm', 'inference_provider') !== 'openai_response_compatible') {
      out = setYamlMappingScalar(out, 'llm', 'inference_provider', 'openai_response_compatible')
    }
    if (
      getYamlMappingScalar(out, 'llm', 'endpoint') !== `${root}/v1` &&
      !(out.includes('endpoint') && getYamlPathScalar(out, ['llm', 'endpoint']) === `${root}/v1`)
    ) {
      out = setYamlMappingScalar(out, 'llm', 'endpoint', `${root}/v1`)
    }
    if (apiKey && getYamlPathScalar(out, ['llm', 'api_key']) !== apiKey) {
      out = setYamlMappingScalar(out, 'llm', 'api_key', apiKey)
    }
  }
  if (model) {
    if (getYamlPathScalar(out, ['llm', 'model']) !== model)
      out = setYamlMappingScalar(out, 'llm', 'model', model)
    if (Number(getYamlMappingScalar(out, 'llm', 'context_window_tokens')) !== 128000) {
      out = setYamlMappingScalar(out, 'llm', 'context_window_tokens', 128000).replace(
        /context_window_tokens: "128000"/,
        'context_window_tokens: 128000',
      )
    }
  }
  return out
}

/** OpenPencil(2026-12-20 增,第 60 家):配置目录 settings.json(version 1 + builtin_agents)。 */
function applyOpenPencil(text, { gatewayBaseUrl, apiKey, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  let existing
  if (!raw.trim()) {
    existing = { version: 1, builtin_agents: [] }
  } else {
    try {
      existing = JSON.parse(raw)
    } catch {
      throw new Error('OpenPencil 的 settings.json 不是合法 JSON,保持原样不写')
    }
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
      throw new Error('OpenPencil 的 settings.json 不是 OpenPencil 能读的配置,保持原样不写')
    }
    if (existing.version !== undefined && existing.version !== 1) {
      throw new Error(
        `OpenPencil 的 settings.json 版本是 ${existing.version},不是它认的 1,保持原样不写`,
      )
    }
  }
  const list = Array.isArray(existing.builtin_agents) ? existing.builtin_agents.slice() : []
  const idx = list.findIndex((a) => a && typeof a === 'object' && a.id === 'ihui')
  const prev = idx >= 0 && list[idx] && typeof list[idx] === 'object' ? list[idx] : {}
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || prev.model || 'default'
  const prevModels = Array.isArray(prev.models) ? prev.models : prev.model ? [prev.model] : []
  const models = [ref, ...prevModels.filter((m) => m !== ref)].slice(0, 64)
  const entry = {
    ...prev,
    id: 'ihui',
    preset: prev.preset || 'custom',
    display_name: prev.display_name || 'IHUI',
    kind: 'openai-compat',
    api_key: apiKey || prev.api_key || '',
    model: ref,
    ...(models.length > 1 ? { models } : {}),
    base_url: root ? `${root}/v1` : prev.base_url || '',
    enabled: typeof prev.enabled === 'boolean' ? prev.enabled : true,
  }
  if (idx >= 0) list[idx] = entry
  else list.push(entry)
  const next = { ...existing, version: 1, builtin_agents: list }
  if (JSON.stringify(existing) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** AstrBot(2026-12-20 增,第 61 家):<ASTRBOT_ROOT 或 ~/.astrbot>/data/cmd_config.json 的 provider_sources + provider。 */
function applyAstrBot(text, { gatewayBaseUrl, apiKey, model }) {
  let raw = text == null ? '' : String(text)
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1)
  if (!model && !gatewayBaseUrl) return raw
  let existing
  if (!raw.trim()) {
    existing = { provider_sources: [], provider: [] }
  } else {
    try {
      existing = JSON.parse(raw)
    } catch {
      throw new Error('AstrBot 的 cmd_config.json 不是合法 JSON,保持原样不写')
    }
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
      throw new Error('AstrBot 的 cmd_config.json 不是它能读的配置,保持原样不写')
    }
  }
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const sources = Array.isArray(existing.provider_sources) ? existing.provider_sources.slice() : []
  const sIdx = sources.findIndex((s) => s && typeof s === 'object' && s.id === 'ihui')
  const prevS = sIdx >= 0 && sources[sIdx] && typeof sources[sIdx] === 'object' ? sources[sIdx] : {}
  const source = {
    ...prevS,
    id: 'ihui',
    provider: 'openai',
    type: 'openai_chat_completion',
    provider_type: 'chat_completion',
    enable: true,
    key: apiKey ? [apiKey] : Array.isArray(prevS.key) ? prevS.key : [],
    api_base: root ? `${root}/v1` : prevS.api_base || '',
    timeout: 120,
    proxy: '',
    custom_headers: {},
  }
  if (sIdx >= 0) sources[sIdx] = source
  else sources.push(source)
  const models = Array.isArray(existing.provider) ? existing.provider.slice() : []
  const others = models.filter(
    (m) => !(m && typeof m === 'object' && m.provider_source_id === 'ihui'),
  )
  const prevM = models.find((m) => m && typeof m === 'object' && m.provider_source_id === 'ihui')
  const ref = model || prevM?.model || 'default'
  const pickId = `ihui/${ref}`
  const entryModel = {
    ...(prevM && typeof prevM === 'object' ? prevM : {}),
    id: pickId,
    enable: true,
    provider_source_id: 'ihui',
    model: ref,
    modalities: ['text', 'image', 'tool_use'],
    custom_extra_body: {},
    max_context_tokens: 128000,
  }
  const next = { ...existing, provider_sources: sources, provider: [...others, entryModel] }
  const useRunner = existing.agent_runner && typeof existing.agent_runner === 'object'
  if (useRunner) {
    next.agent_runner = {
      ...existing.agent_runner,
      config: {
        ...(existing.agent_runner.config && typeof existing.agent_runner.config === 'object'
          ? existing.agent_runner.config
          : {}),
        model: {
          ...(existing.agent_runner.config?.model &&
          typeof existing.agent_runner.config.model === 'object'
            ? existing.agent_runner.config.model
            : {}),
          provider_id: pickId,
        },
      },
    }
  } else {
    next.provider_settings = {
      ...(existing.provider_settings && typeof existing.provider_settings === 'object'
        ? existing.provider_settings
        : {}),
      default_provider_id: pickId,
    }
  }
  if (JSON.stringify(existing) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

function resolveGrokAppDir(home, env) {
  if (env.GROK_APP_HOME && String(env.GROK_APP_HOME).trim()) return env.GROK_APP_HOME.trim()
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (!isolated && process.platform === 'win32')
    return join(env.APPDATA || join(base, 'AppData', 'Roaming'), 'grokapp', 'grok-app', 'data')
  if (!isolated && process.platform === 'darwin')
    return join(base, 'Library', 'Application Support', 'com.grokapp.grok-app')
  return join(base, '.grok-app')
}

function resolveSnowPaths(home, env) {
  const base = home || resolveAgentHome(env)
  const dir =
    env.SNOW_CONFIG_DIR && isAbsolute(env.SNOW_CONFIG_DIR)
      ? env.SNOW_CONFIG_DIR
      : join(base, '.snow')
  return {
    dir,
    profile: join(dir, 'profiles', 'ihui.json'),
    activeFile: join(dir, 'active-profile.json'),
    config: join(dir, 'config.json'),
  }
}

/** Snow CLI(2026-12-20 增,第 62 家):profiles/ihui.json + active-profile.json + config.json 副本。 */
function applySnowProfile(text, baseText, { gatewayBaseUrl, apiKey, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  let existing
  if (raw.trim()) {
    existing = JSON.parse(raw)
  } else if (baseText && String(baseText).trim()) {
    try {
      existing = JSON.parse(String(baseText))
    } catch {
      existing = { snowcfg: {} }
    }
  } else {
    existing = { snowcfg: {} }
  }
  if (!existing || typeof existing !== 'object' || Array.isArray(existing))
    existing = { snowcfg: {} }
  const prevCfg = existing.snowcfg && typeof existing.snowcfg === 'object' ? existing.snowcfg : {}
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || prevCfg.advancedModel || 'default'
  const cfg = {
    ...prevCfg,
    ...(root ? { baseUrl: `${root}/v1`, baseUrlMode: prevCfg.baseUrlMode || 'custom' } : {}),
    ...(apiKey ? { apiKey } : {}),
    requestMethod: 'chat',
    advancedModel: ref,
    basicModel: ref,
    maxContextTokens: 200000,
    maxTokens: 64000,
  }
  delete cfg.oauth
  const next = { ...existing, snowcfg: cfg }
  if (JSON.stringify(existing) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** Grok App(2026-12-20 增,第 63 家):数据目录 agent-home/config.toml 的 [model.ihui] 通道(不改 [models].default 路由)。 */
function applyGrokApp(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return out
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || getTomlValue(out, 'model.ihui', 'model') || 'default'
  const section = 'model.ihui'
  const setKey = (key, value) => {
    if (getTomlValue(out, section, key) !== value) out = setTomlValue(out, section, key, value)
  }
  setKey('model', ref)
  if (root && getTomlValue(out, section, 'base_url') !== `${root}/v1`)
    out = setTomlValue(out, section, 'base_url', `${root}/v1`)
  if (getTomlValue(out, section, 'name') !== 'IHUI')
    out = setTomlValue(out, section, 'name', 'IHUI')
  if (apiKey && getTomlValue(out, section, 'api_key') !== apiKey)
    out = setTomlValue(out, section, 'api_key', apiKey)
  if (getTomlValue(out, section, 'api_backend') !== 'chat_completions')
    out = setTomlValue(out, section, 'api_backend', 'chat_completions')
  if (getTomlValue(out, section, 'app_provider_mode') !== 'generic')
    out = setTomlValue(out, section, 'app_provider_mode', 'generic')
  const modelsJson = JSON.stringify([{ id: ref, name: ref, contextWindow: 128000 }])
  if (getTomlRaw(out, section, 'app_models') !== JSON.stringify(modelsJson))
    out = setTomlValue(out, section, 'app_models', modelsJson)
  if (getTomlValue(out, section, 'app_efforts') !== '[]')
    out = setTomlValue(out, section, 'app_efforts', '[]')
  if (getTomlValue(out, section, 'supports_reasoning_effort') !== false)
    out = setTomlRaw(out, section, 'supports_reasoning_effort', 'false')
  if (getTomlValue(out, section, 'context_window') !== 128000)
    out = setTomlRaw(out, section, 'context_window', '128000')
  return out
}

function resolveMiniqDir(home, env) {
  if (env.MINIQ_DATA_DIR && String(env.MINIQ_DATA_DIR).trim()) return env.MINIQ_DATA_DIR.trim()
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (!isolated && process.platform === 'win32')
    return join(env.LOCALAPPDATA || join(base, 'AppData', 'Local'), 'miniq')
  return join(base, '.local', 'share', 'miniq')
}

/** miniQ(2026-12-20 增,第 64 家):settings.json 的 provider 对象。 */
function applyMiniq(text, { gatewayBaseUrl, apiKey, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  const obj = raw.trim() ? JSON.parse(raw) : {}
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    throw new Error('miniQ 的 settings.json 不是 JSON 对象,未改动')
  const prev = obj.provider && typeof obj.provider === 'object' ? obj.provider : {}
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const ref = model || prev.model || 'default'
  const nextProvider = {
    ...prev,
    ...(root ? { baseUrl: `${root}/v1` } : {}),
    ...(apiKey ? { apiKey } : {}),
    model: ref,
    apiProtocol: 'chat_completions',
  }
  const next = { ...obj, provider: nextProvider }
  if (JSON.stringify(obj) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** cc-haha(2026-12-20 增,第 65 家):cc-haha/providers.json provider 列表维护 id='ihui' 条目并设为 activeId。 */
function applyCcHaha(text, { gatewayBaseUrl, apiKey, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  let obj
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('cc-haha 的 providers.json 不是 JSON 对象,未改动')
  } else {
    obj = {
      schemaVersion: 11,
      activeId: null,
      providers: [],
      providerOrder: [],
      officialProviderModels: {},
      officialProviderContextWindows: {},
    }
  }
  const list = Array.isArray(obj.providers) ? obj.providers.slice() : []
  const idx = list.findIndex((p) => p && p.id === 'ihui')
  const prev = idx >= 0 ? list[idx] : {}
  const prevModels = prev.models && typeof prev.models === 'object' ? prev.models : {}
  const ref =
    model ||
    (typeof prevModels.main === 'string' ? prevModels.main.replace(/\[1m\]$/, '') : '') ||
    'default'
  const entry = {
    ...prev,
    id: 'ihui',
    presetId: 'ihui',
    name: prev.name || 'IHUI',
    ...(root ? { baseUrl: root } : {}),
    ...(apiKey ? { apiKey } : { apiKey: '' }),
    apiFormat: 'anthropic',
    runtimeKind: 'anthropic_compatible',
    toolSearchEnabled: prev.toolSearchEnabled === undefined ? false : prev.toolSearchEnabled,
    models: {
      main: ref,
      haiku:
        prevModels.haiku && String(prevModels.haiku).startsWith('ihui/') ? prevModels.haiku : ref,
      sonnet:
        prevModels.sonnet && String(prevModels.sonnet).startsWith('ihui/')
          ? prevModels.sonnet
          : ref,
      opus: prevModels.opus && String(prevModels.opus).startsWith('ihui/') ? prevModels.opus : ref,
    },
    modelContextWindows: { ...(prev.modelContextWindows || {}), [ref]: 128000 },
    modelMaxOutputTokens: { ...(prev.modelMaxOutputTokens || {}), [ref]: 16384 },
  }
  if (idx >= 0) list[idx] = entry
  else list.push(entry)
  const builtin = ['claude-official', 'openai-official', 'grok-official', 'deepseek-account']
  let order = Array.isArray(obj.providerOrder)
    ? obj.providerOrder.slice()
    : list.map((p) => p?.id).filter(Boolean)
  if (!order.includes('ihui')) {
    const at = order.findIndex((o) => builtin.includes(o))
    if (at < 0) order.push('ihui')
    else order.splice(at, 0, 'ihui')
  }
  const next = { ...obj, providers: list, activeId: 'ihui', providerOrder: order }
  if (JSON.stringify(obj) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** Copilot (JetBrains)(2026-12-20 增,第 66 家):byok.json 路径(XDG_CONFIG_HOME / Windows LocalAppData / ~/.config)。 */
function resolveCopilotJetBrainsPath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (!isolated && env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME)) {
    return join(env.XDG_CONFIG_HOME, 'github-copilot', 'byok.json')
  }
  if (!isolated && process.platform === 'win32') {
    return join(env.LOCALAPPDATA || join(base, 'AppData', 'Local'), 'github-copilot', 'byok.json')
  }
  return join(base, '.config', 'github-copilot', 'byok.json')
}

/** Copilot (JetBrains) BYOK:byok.json 的 ihui-provider-config / ihui-api-key / ihui-models-config 三键,保留用户其它键。 */
function applyCopilotJetBrains(text, { gatewayBaseUrl, apiKey, model }) {
  const raw = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return raw
  let obj = {}
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('Copilot (JetBrains) 的 byok.json 不是 JSON 对象,未改动')
  }
  const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : ''
  const cfgKey = 'ihui-provider-config'
  const keyKey = 'ihui-api-key'
  const modelsKey = 'ihui-models-config'
  const prevModels =
    obj[modelsKey] && typeof obj[modelsKey] === 'object' && !Array.isArray(obj[modelsKey])
      ? obj[modelsKey]
      : {}
  const ref = model || Object.keys(prevModels)[0] || 'default'
  const prevEntry = prevModels[ref] && typeof prevModels[ref] === 'object' ? prevModels[ref] : {}
  const deploymentUrl = root
    ? `${root}/v1/chat/completions`
    : typeof prevEntry.deploymentUrl === 'string'
      ? prevEntry.deploymentUrl
      : ''
  const entry = {
    deploymentUrl,
    isRegistered: prevEntry.isRegistered === false ? false : true,
    isCustomModel: true,
    modelCapabilities: {
      name: `IHUI · ${ref}`,
      maxInputTokens: 128000,
      maxOutputTokens: 16000,
      toolCalling: true,
      vision: true,
      thinking: false,
    },
  }
  const next = {
    ...obj,
    [cfgKey]: { groupName: 'ihui', apiType: 'chatCompletions' },
    ...(apiKey ? { [keyKey]: apiKey } : {}),
    [modelsKey]: { [ref]: entry },
  }
  if (JSON.stringify(obj) === JSON.stringify(next)) return raw
  return `${JSON.stringify(next, null, 2)}\n`
}

/** Reasonix Studio(2026-12-20 增,第 67 家):REASONIX_HOME / Windows %APPDATA%\\reasonix / ~/.reasonix 下 config.toml + .env。 */
function resolveReasonixPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  let dir
  if (env.REASONIX_HOME && String(env.REASONIX_HOME).trim()) dir = String(env.REASONIX_HOME).trim()
  else if (!isolated && process.platform === 'win32')
    dir = join(env.APPDATA || join(base, 'AppData', 'Roaming'), 'reasonix')
  else dir = join(base, '.reasonix')
  return { dir, config: join(dir, 'config.toml'), envFile: join(dir, '.env') }
}

function parseReasonixConfig(raw) {
  const text = String(raw ?? '')
  const lines = text.split(/\r?\n/)
  const out = { baseUrl: null, model: null }
  const range = findTomlArrayBlocks(lines, '[[providers]]', 'name', 'ihui')[0]
  if (range) {
    const chunk = lines.slice(range.start, range.end).join('\n')
    const readQuoted = (key) => {
      const m = chunk.match(new RegExp(`^\\s*${key}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"\\s*$`, 'm'))
      return m ? JSON.parse(`"${m[1]}"`) : null
    }
    out.baseUrl = readQuoted('base_url')
    out.model = readQuoted('default') || readQuoted('model')
    if (!out.model) {
      const arr = chunk.match(/^\s*models\s*=\s*\[\s*"((?:[^"\\]|\\.)*)"/m)
      if (arr) out.model = JSON.parse(`"${arr[1]}"`)
    }
  }
  const dm = text.match(/^\s*default_model\s*=\s*"ihui\/((?:[^"\\]|\\.)*)"/m)
  if (dm) out.model = JSON.parse(`"${dm[1]}"`)
  return out
}

/** Reasonix Studio 的 config.toml 维护 [[providers]] name='ihui' 与 default_model='ihui/<模型>',Key 只进 .env。 */
function applyReasonix(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  if (!model && !gatewayBaseUrl) return rawText
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const prev = parseReasonixConfig(rawText)
  const root = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : prev.baseUrl || ''
  const ref = model || prev.model || 'default'
  const ranges = findTomlArrayBlocks(lines, '[[providers]]', 'name', 'ihui').sort(
    (a, b) => b.start - a.start,
  )
  for (const r of ranges) lines.splice(r.start, r.end - r.start)
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
  if (lines.length > 0) lines.push('')
  lines.push(
    '[[providers]]',
    'name = "ihui"',
    'kind = "openai"',
    `base_url = ${JSON.stringify(root)}`,
    'api_key_env = "IHUI_REASONIX_API_KEY"',
    `models = [${JSON.stringify(ref)}]`,
    `default = ${JSON.stringify(ref)}`,
    'reasoning_protocol = "openai"',
    'no_proxy = true',
  )
  let out = `${lines.join(eol)}${eol}`
  out = setTomlValue(out, '', 'default_model', `ihui/${ref}`)
  return out
}

function readReasonixCombinedRaw(home, env) {
  const paths = resolveReasonixPaths({ home, env })
  const configText = readIfExists(paths.config)
  const envText = readIfExists(paths.envFile)
  if (!configText.trim() && !envText.trim()) return ''
  return JSON.stringify({ config: configText, env: envText })
}

/** Tuanjie Cowork(2026-12-20 增,第 68 家):~/.codely/settings.json 的 customModelProviders / customModels。 */
function applyTuanjieCowork(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  const obj = out && out.trim() ? JSON.parse(out) : {}
  const providers = Array.isArray(obj.customModelProviders) ? obj.customModelProviders.slice() : []
  const models = Array.isArray(obj.customModels) ? obj.customModels.slice() : []
  const prevProv = providers.find((p) => p && typeof p === 'object' && p.id === 'ihui')
  const prevModel = models.find(
    (m) => m && typeof m === 'object' && (m.providerId === 'ihui' || m.id === 'ihui'),
  )
  if (!prevProv && !prevModel && !gatewayBaseUrl && !apiKey && !model) return text
  const ref =
    model || (prevModel && typeof prevModel.model === 'string' ? prevModel.model : '') || 'default'
  const nextProv = { ...(prevProv && typeof prevProv === 'object' ? prevProv : {}) }
  nextProv.id = 'ihui'
  if (!nextProv.name) nextProv.name = 'IHUI'
  if (gatewayBaseUrl) nextProv.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) nextProv.apiKey = apiKey
  nextProv.authType = 'openai'
  const nextModel = { ...(prevModel && typeof prevModel === 'object' ? prevModel : {}) }
  nextModel.id = 'ihui'
  nextModel.providerId = 'ihui'
  nextModel.model = ref
  nextModel.displayName = ref
  nextModel.wireApi = 'chat'
  if (typeof nextModel.supportsMultimodal !== 'boolean') nextModel.supportsMultimodal = false
  if (!Array.isArray(nextModel.roles) || nextModel.roles.length === 0) nextModel.roles = ['model']
  obj.customModelProviders = [
    ...providers.filter((p) => !(p && typeof p === 'object' && p.id === 'ihui')),
    nextProv,
  ]
  obj.customModels = [
    ...models.filter(
      (m) => !(m && typeof m === 'object' && (m.providerId === 'ihui' || m.id === 'ihui')),
    ),
    nextModel,
  ]
  const nextText = `${JSON.stringify(obj, null, 2)}\n`
  return nextText === out ? out : nextText
}

/** NextAI Translator(2026-12-20 增,第 69 家):配置目录下 xyz.yetone.apps.openai-translator/config.json。 */
function resolveNextAITranslatorPath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  let dirBase
  if (!isolated && process.platform === 'win32')
    dirBase = env.APPDATA || join(base, 'AppData', 'Roaming')
  else if (!isolated && process.platform === 'darwin')
    dirBase = join(base, 'Library', 'Application Support')
  else if (!isolated && env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME))
    dirBase = env.XDG_CONFIG_HOME
  else dirBase = join(base, '.config')
  return join(dirBase, 'xyz.yetone.apps.openai-translator', 'config.json')
}

function applyNextAITranslator(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  const obj = out && out.trim() ? JSON.parse(out) : {}
  if (gatewayBaseUrl) {
    obj.provider = 'OpenAI'
    obj.apiURL = stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')
    obj.apiURLPath = '/v1/chat/completions'
  }
  if (apiKey) obj.apiKeys = apiKey
  if (model) {
    obj.apiModel = model
    if (obj.customModelName !== undefined && obj.apiModel !== '__custom__')
      delete obj.customModelName
  }
  const nextText = `${JSON.stringify(obj, null, 2)}\n`
  return nextText === out ? out : nextText
}

/** Juggler(2026-12-20 增,第 70 家):配置目录下 accounts.json + credentials.json,acct id custom-ihui。 */
function resolveJugglerPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  let dir
  if (env.JUGGLER_CONFIG_DIR && isAbsolute(String(env.JUGGLER_CONFIG_DIR).trim()))
    dir = String(env.JUGGLER_CONFIG_DIR).trim()
  else if (process.platform === 'darwin' || process.platform === 'win32')
    dir = join(base, '.juggler')
  else if (!isolated && env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME))
    dir = join(env.XDG_CONFIG_HOME, 'juggler')
  else dir = join(base, '.config', 'juggler')
  return { dir, accounts: join(dir, 'accounts.json'), credentials: join(dir, 'credentials.json') }
}

const JUGGLER_ACCOUNT_ID = 'custom-ihui'
const JUGGLER_KEY_SLOT = 'custom_ihui_api_key'

function applyJugglerAccounts(text, { gatewayBaseUrl }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  if (obj.version !== undefined && obj.version !== 1) return rawText
  const accounts =
    obj.accounts && typeof obj.accounts === 'object' && !Array.isArray(obj.accounts)
      ? { ...obj.accounts }
      : {}
  const prev =
    accounts[JUGGLER_ACCOUNT_ID] && typeof accounts[JUGGLER_ACCOUNT_ID] === 'object'
      ? accounts[JUGGLER_ACCOUNT_ID]
      : {}
  const next = {
    ...prev,
    type: 'openai-compatible',
    displayName: prev.displayName || 'IHUI',
    settings: { ...(prev.settings && typeof prev.settings === 'object' ? prev.settings : {}) },
  }
  if (gatewayBaseUrl) next.settings.baseURL = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  accounts[JUGGLER_ACCOUNT_ID] = next
  const nextObj = { version: 1, ...obj, accounts }
  const out = `${JSON.stringify(nextObj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function applyJugglerCredentials(text, { apiKey }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    if (apiKey) obj[JUGGLER_KEY_SLOT] = apiKey
  }
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseJugglerFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const acctFile = box.accountsFile && typeof box.accountsFile === 'object' ? box.accountsFile : box
  const accounts =
    acctFile.accounts && typeof acctFile.accounts === 'object' ? acctFile.accounts : {}
  const acct = accounts[JUGGLER_ACCOUNT_ID] || {}
  const creds = box.credentials && typeof box.credentials === 'object' ? box.credentials : {}
  const base =
    acct.settings && typeof acct.settings.baseURL === 'string' ? acct.settings.baseURL : ''
  return {
    model: null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof creds[JUGGLER_KEY_SLOT] === 'string' ? creds[JUGGLER_KEY_SLOT] : null,
  }
}

function readJugglerCombinedRaw(home, env) {
  const paths = resolveJugglerPaths({ home, env })
  const accountsText = readIfExists(paths.accounts)
  const credsText = readIfExists(paths.credentials)
  if (!accountsText.trim() && !credsText.trim()) return ''
  return JSON.stringify({
    accountsFile: accountsText.trim() ? JSON.parse(accountsText) : {},
    credentials: credsText.trim() ? JSON.parse(credsText) : {},
  })
}

/** Open Code Review(2026-12-20 增,第 71 家):~/.opencodereview/config.json 的 custom_providers.ihui。 */
function applyOpenCodeReview(text, { gatewayBaseUrl, apiKey, model }) {
  let out = text
  const obj = out && out.trim() ? JSON.parse(out) : {}
  const custom =
    obj.custom_providers &&
    typeof obj.custom_providers === 'object' &&
    !Array.isArray(obj.custom_providers)
      ? { ...obj.custom_providers }
      : {}
  const prev = custom.ihui && typeof custom.ihui === 'object' ? custom.ihui : null
  if (!prev && !gatewayBaseUrl && !apiKey && !model) return text
  const ref = model || (prev && typeof prev.model === 'string' ? prev.model : '') || 'default'
  const entry = { ...(prev || {}), protocol: 'openai', model: ref }
  if (gatewayBaseUrl) entry.url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) entry.api_key = apiKey
  custom.ihui = entry
  obj.custom_providers = custom
  obj.provider = 'ihui'
  obj.model = ref
  const nextText = `${JSON.stringify(obj, null, 2)}\n`
  return nextText === out ? out : nextText
}

/** QwenPaw(2026-12-20 增,第 72 家):工作目录 config.json + agent.json,秘密目录 providers/custom/ihui.json。 */
function resolveQwenPawPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let work = env.QWENPAW_WORKING_DIR && String(env.QWENPAW_WORKING_DIR).trim()
  if (work) {
    if (work === '~') work = base
    else if (work.startsWith('~/') || work.startsWith('~\\')) work = join(base, work.slice(2))
  } else {
    work = join(base, '.qwenpaw')
    if (existsSync(join(base, '.copaw'))) work = join(base, '.copaw')
  }
  let secret = env.QWENPAW_SECRET_DIR && String(env.QWENPAW_SECRET_DIR).trim()
  if (!secret) {
    const dotenv = readIfExists(join(work, '.env'))
    if (dotenv.trim()) {
      const v = parseEnvFile(dotenv).get('QWENPAW_SECRET_DIR')
      if (v) secret = v.trim()
    }
  }
  if (secret) {
    if (secret === '~') secret = base
    else if (secret.startsWith('~/') || secret.startsWith('~\\'))
      secret = join(base, secret.slice(2))
  } else secret = `${work}.secret`
  const config = join(work, 'config.json')
  let agentWork = join(work, 'workspaces', 'default')
  const cfgText = readIfExists(config)
  if (cfgText.trim()) {
    try {
      const cfg = JSON.parse(cfgText)
      const def = cfg?.agents?.profiles?.default?.workspace_dir
      if (typeof def === 'string' && def.trim()) agentWork = isAbsolute(def) ? def : join(work, def)
    } catch {
      /* 读不懂工作区配置时退回默认目录 */
    }
  }
  return {
    work,
    secret,
    config,
    provider: join(secret, 'providers', 'custom', 'ihui.json'),
    agentConfig: join(agentWork, 'agent.json'),
  }
}

function applyQwenPawProvider(text, { gatewayBaseUrl, apiKey, model }) {
  const prev = text && text.trim() ? JSON.parse(text) : {}
  if (!prev.id && !gatewayBaseUrl && !apiKey && !model) return text
  const out = { ...prev }
  const ref =
    model ||
    (Array.isArray(prev.extra_models) && prev.extra_models[0] && prev.extra_models[0].id) ||
    'default'
  out.id = 'ihui'
  out.name = 'IHUI'
  if (gatewayBaseUrl) out.base_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) out.api_key = apiKey
  out.chat_model = 'OpenAIChatModel'
  out.is_custom = true
  if (out.enabled === undefined) out.enabled = true
  const oldModels = Array.isArray(prev.extra_models) ? prev.extra_models : []
  const prevModel = oldModels.find((m) => m && typeof m === 'object' && m.id === ref)
  const merged = { ...(prevModel || {}) }
  if (!merged.id) merged.id = ref
  if (!merged.name) merged.name = ref
  if (!merged.source) merged.source = 'custom'
  if (typeof merged.supports_tool_calling !== 'boolean') merged.supports_tool_calling = true
  if (typeof merged.supports_image !== 'boolean') merged.supports_image = false
  out.extra_models = [
    ...oldModels.filter((m) => m && typeof m === 'object' && m.id !== ref),
    merged,
  ]
  const nextText = `${JSON.stringify(out, null, 2)}\n`
  return nextText === text ? text : nextText
}

function applyQwenPawAgent(text, { model }) {
  const rawText = text == null ? '' : String(text)
  const prev = rawText.trim() ? JSON.parse(rawText) : {}
  const prevActive =
    prev.active_model && typeof prev.active_model === 'object' ? prev.active_model : null
  const ref =
    model || (prevActive && prevActive.provider_id === 'ihui' ? prevActive.model : '') || 'default'
  const out = { ...prev, active_model: { ...(prevActive || {}), provider_id: 'ihui', model: ref } }
  const nextText = `${JSON.stringify(out, null, 2)}\n`
  return nextText === rawText ? rawText : nextText
}

function readQwenPawCombinedRaw(home, env) {
  const paths = resolveQwenPawPaths({ home, env })
  const providerText = readIfExists(paths.provider)
  const agentText = readIfExists(paths.agentConfig)
  if (!providerText.trim() && !agentText.trim()) return ''
  return JSON.stringify({
    provider: providerText.trim() ? JSON.parse(providerText) : {},
    agent: agentText.trim() ? JSON.parse(agentText) : {},
  })
}

function parseQwenPawFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const provider = box.provider && typeof box.provider === 'object' ? box.provider : {}
  const agent = box.agent && typeof box.agent === 'object' ? box.agent : {}
  const active =
    agent.active_model && typeof agent.active_model === 'object' ? agent.active_model : null
  const models = Array.isArray(provider.extra_models) ? provider.extra_models : []
  const base = typeof provider.base_url === 'string' ? provider.base_url : ''
  return {
    model:
      active && active.provider_id === 'ihui' && typeof active.model === 'string'
        ? active.model
        : (models[0] && models[0].id) || null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof provider.api_key === 'string' ? provider.api_key : null,
  }
}

/** Raycast(2026-12-20 增,第 73 家):~/.config/raycast/ai/providers.yaml 的 providers 列表项 id=ihui。 */
function raycastProviderBlock({ gatewayBaseUrl, apiKey, model }) {
  const ref = model || 'default'
  const baseUrl = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : ''
  const lines = ['  - id: ihui', '    name: IHUI', `    base_url: ${baseUrl}`]
  if (apiKey) lines.push('    api_keys:', `      ihui: ${apiKey}`)
  lines.push(
    '    models:',
    `      - id: ${ref}`,
    `        name: ${ref}`,
    '        abilities:',
    '          temperature:',
    '            supported: true',
    '          vision:',
    '            supported: false',
    '          system_message:',
    '            supported: true',
    '          tools:',
    '            supported: true',
    '          reasoning_effort:',
    '            supported: false',
  )
  return lines
}

function findRaycastBlock(raw) {
  const lines = String(raw ?? '').split(/\r?\n/)
  const head = lines.findIndex((l) => /^providers\s*:/.test(l))
  if (head < 0) return { lines, head: -1, start: -1, end: -1 }
  let end = lines.length
  for (let i = head + 1; i < lines.length; i += 1) {
    const l = lines[i]
    if (l.trim() === '' || /^\s/.test(l) || /^#/.test(l)) continue
    end = i
    break
  }
  let start = -1
  for (let i = head + 1; i < end; i += 1) {
    const m = lines[i].match(/^(\s*)-\s+id\s*:\s*['"]?ihui['"]?\s*$/)
    if (!m) continue
    start = i
    let itemEnd = end
    for (let j = i + 1; j < end; j += 1) {
      if (/^\s*-\s+/.test(lines[j]) && lines[j].match(/^(\s*)/)[1].length <= m[1].length) {
        itemEnd = j
        break
      }
    }
    return { lines, head, start, end: itemEnd, blockEnd: end }
  }
  return { lines, head, start: -1, end: -1, blockEnd: end }
}

function applyRaycast(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  if (!rawText.trim() && !gatewayBaseUrl && !model) return rawText
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const parsed = parseRaycastFields(rawText)
  if (!gatewayBaseUrl && !apiKey && !model && !parsed.isOurs) return rawText
  const block = raycastProviderBlock({
    gatewayBaseUrl: gatewayBaseUrl || parsed.baseUrl,
    apiKey: apiKey || parsed.apiKey,
    model: model || parsed.model,
  })
  const info = findRaycastBlock(rawText)
  const lines = info.lines.slice()
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  let out
  if (info.head < 0) {
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
    if (lines.length > 0) lines.push('')
    lines.push('providers:', ...block)
    out = `${lines.join(eol)}${eol}`
  } else {
    let insertAt
    if (info.start >= 0) {
      lines.splice(info.start, info.end - info.start)
      insertAt =
        info.start >= info.blockEnd ? lines.length : info.blockEnd - (info.end - info.start)
    } else {
      // 若 providers: [] / {} 行内写空,改成块式
      if (
        /^providers\s*:\s*\[\s*\]\s*$/.test(lines[info.head]) ||
        /^providers\s*:\s*\{\s*\}\s*$/.test(lines[info.head])
      ) {
        lines[info.head] = 'providers:'
      }
      insertAt = info.blockEnd
    }
    while (insertAt > info.head + 1 && lines[insertAt - 1].trim() === '') insertAt -= 1
    lines.splice(insertAt, 0, ...block)
    out = `${lines.join(eol)}${eol}`
  }
  return out === rawText ? rawText : out
}

function parseRaycastFields(raw) {
  const text = String(raw ?? '')
  const info = findRaycastBlock(text)
  if (info.head < 0 || info.start < 0) {
    return { baseUrl: null, model: null, apiKey: null, isOurs: false }
  }
  const chunk = info.lines.slice(info.start + 1, info.end).join('\n')
  const baseM = chunk.match(/^\s*base_url\s*:\s*['"]?([^\s'"]+)['"]?\s*$/m)
  const modelM = chunk.match(/^\s*-\s+id\s*:\s*['"]?([^\s'"]+)['"]?\s*$/m)
  let key = null
  const keyM = chunk.match(/^\s*api_keys\s*:\s*$/m)
  if (keyM) {
    const rest = chunk.slice(chunk.indexOf(keyM[0]) + keyM[0].length)
    const km = rest.match(new RegExp('^\\s*ihui\\s*:\\s*[\'"]?([^\\s\'"]+)[\'"]?\\s*$', 'm'))
    if (km) key = km[1]
  }
  return {
    baseUrl: baseM ? baseM[1].replace(/\/v1$/, '') : null,
    model: modelM ? modelM[1] : null,
    apiKey: key,
    isOurs: true,
  }
}

/** OpenHanako(2026-12-20 增,第 74 家):$HANA_HOME(默认 ~/.hanako) 的 provider-catalog.json + agents/<主 agent>/config.yaml。 */
function resolveHanakoPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let dir = env.HANA_HOME && String(env.HANA_HOME).trim()
  if (dir) {
    if (dir === '~') dir = base
    else if (dir.startsWith('~/') || dir.startsWith('~\\')) dir = join(base, dir.slice(2))
  } else dir = join(base, '.hanako')
  let agentId = ''
  try {
    const prefs = JSON.parse(readIfExists(join(dir, 'user', 'preferences.json')) || '{}')
    agentId = prefs.primaryAgent || prefs.primary_agent || ''
  } catch {
    /* 读不懂 preferences 时退回目录扫描 */
  }
  if (!agentId) {
    try {
      const dirs = readdirSync(join(dir, 'agents'), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
      agentId = dirs[0] || 'default'
    } catch {
      agentId = 'default'
    }
  }
  return {
    dir,
    catalog: join(dir, 'provider-catalog.json'),
    agentConfig: join(dir, 'agents', agentId, 'config.yaml'),
  }
}

function applyHanakoCatalog(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  if (rawText.trim().startsWith('HANA-SECRET-')) return rawText
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  const providers =
    obj.providers && typeof obj.providers === 'object' && !Array.isArray(obj.providers)
      ? { ...obj.providers }
      : {}
  const prev = providers.ihui && typeof providers.ihui === 'object' ? providers.ihui : null
  if (!prev && !gatewayBaseUrl && !apiKey && !model) return rawText
  const ref =
    model ||
    (prev && Array.isArray(prev.models) && prev.models[0] && prev.models[0].id) ||
    'default'
  const next = { ...(prev || {}), display_name: 'IHUI', api: 'openai-completions' }
  if (gatewayBaseUrl) next.base_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) next.api_key = apiKey
  const prevModel =
    prev && Array.isArray(prev.models)
      ? prev.models.find((m) => m && typeof m === 'object' && m.id === ref)
      : null
  next.models = [
    {
      ...(prevModel || {}),
      id: ref,
      name: ref,
      image: typeof prevModel?.image === 'boolean' ? prevModel.image : false,
      reasoning: typeof prevModel?.reasoning === 'boolean' ? prevModel.reasoning : false,
    },
  ]
  providers.ihui = next
  obj.catalogVersion = obj.catalogVersion ?? 2
  obj.providers = providers
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function applyHanakoAgentYaml(text, { model }) {
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const prevProvider = getYamlPathScalar(rawText, ['models', 'chat', 'provider'])
  const prevId = getYamlPathScalar(rawText, ['models', 'chat', 'id'])
  const ref = model || (prevProvider === 'ihui' && prevId ? prevId : '') || 'default'
  const modelsIdx = lines.findIndex((l) => /^models\s*:/.test(l))
  if (modelsIdx < 0) {
    if (lines.length > 0) lines.push('')
    lines.push('models:', '  chat:', `    id: ${JSON.stringify(ref)}`, '    provider: "ihui"')
    return `${lines.join(eol)}${eol}`
  }
  let modelsEnd = lines.length
  for (let i = modelsIdx + 1; i < lines.length; i += 1) {
    if (/^\S/.test(lines[i]) && !/^#/.test(lines[i])) {
      modelsEnd = i
      break
    }
  }
  let chatIdx = -1
  let chatIndent = 2
  for (let i = modelsIdx + 1; i < modelsEnd; i += 1) {
    const m = lines[i].match(/^(\s+)chat\s*:(\s*)(.*)$/)
    if (m) {
      chatIdx = i
      chatIndent = m[1].length
      break
    }
  }
  if (chatIdx >= 0) {
    let chatEnd = modelsEnd
    for (let i = chatIdx + 1; i < modelsEnd; i += 1) {
      if (lines[i].trim() === '') continue
      const indent = lines[i].match(/^(\s*)/)[1].length
      if (indent <= chatIndent) {
        chatEnd = i
        break
      }
    }
    lines.splice(
      chatIdx,
      chatEnd - chatIdx,
      `${' '.repeat(chatIndent)}chat:`,
      `${' '.repeat(chatIndent + 2)}id: ${JSON.stringify(ref)}`,
      `${' '.repeat(chatIndent + 2)}provider: "ihui"`,
    )
  } else {
    let childIndent = 2
    for (let i = modelsIdx + 1; i < modelsEnd; i += 1) {
      if (lines[i].trim() === '') continue
      childIndent = lines[i].match(/^(\s*)/)[1].length
      break
    }
    let insertAt = modelsEnd
    while (insertAt > modelsIdx + 1 && lines[insertAt - 1].trim() === '') insertAt -= 1
    lines.splice(
      insertAt,
      0,
      `${' '.repeat(childIndent)}chat:`,
      `${' '.repeat(childIndent + 2)}id: ${JSON.stringify(ref)}`,
      `${' '.repeat(childIndent + 2)}provider: "ihui"`,
    )
  }
  const out = `${lines.join(eol)}${eol}`
  return out === rawText ? rawText : out
}

function readHanakoCombinedRaw(home, env) {
  const paths = resolveHanakoPaths({ home, env })
  const catalogText = readIfExists(paths.catalog)
  const agentText = readIfExists(paths.agentConfig)
  if (!catalogText.trim() && !agentText.trim()) return ''
  const sealed = catalogText.trim().startsWith('HANA-SECRET-')
  return JSON.stringify({
    catalog: sealed || !catalogText.trim() ? null : JSON.parse(catalogText),
    sealed,
    agentYaml: agentText,
  })
}

function parseHanakoFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const catalog = box.catalog && typeof box.catalog === 'object' ? box.catalog : {}
  const provider =
    catalog.providers && catalog.providers.ihui && typeof catalog.providers.ihui === 'object'
      ? catalog.providers.ihui
      : {}
  const agentYaml = typeof box.agentYaml === 'string' ? box.agentYaml : ''
  const chatProvider = getYamlPathScalar(agentYaml, ['models', 'chat', 'provider'])
  const chatId = getYamlPathScalar(agentYaml, ['models', 'chat', 'id'])
  const base = typeof provider.base_url === 'string' ? provider.base_url : ''
  return {
    model: chatProvider === 'ihui' && chatId ? String(chatId) : null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof provider.api_key === 'string' ? provider.api_key : null,
  }
}

/** LiveAgent(2026-12-20 增,第 75 家):$LIVEAGENT_HOME / $K_BRAIN_HOME / data-dir.json 指向目录 / ~/.liveagent 下 JSONC config.json。 */
function stripJsoncComments(text) {
  let out = ''
  let inStr = false
  let quote = '"'
  let escape = false
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    const n = text[i + 1]
    if (inStr) {
      out += c
      if (escape) escape = false
      else if (c === '\\') escape = true
      else if (c === quote) inStr = false
      continue
    }
    if (c === '"' || c === "'") {
      inStr = true
      quote = c
      out += c
      continue
    }
    if (c === '/' && n === '/') {
      while (i < text.length && text[i] !== '\n') i += 1
      out += '\n'
      continue
    }
    if (c === '/' && n === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    out += c
  }
  return out.replace(/,\s*([}\]])/g, '$1')
}

function resolveLiveAgentPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let dir = env.LIVEAGENT_HOME && String(env.LIVEAGENT_HOME).trim()
  if (!dir && env.K_BRAIN_HOME && String(env.K_BRAIN_HOME).trim())
    dir = String(env.K_BRAIN_HOME).trim()
  if (!dir) {
    const ptr = readIfExists(join(base, '.liveagent', 'data-dir.json'))
    if (ptr.trim()) {
      try {
        const p = JSON.parse(stripJsoncComments(ptr))
        if (p && typeof p.path === 'string' && isAbsolute(p.path)) dir = p.path
      } catch {
        /* 读不懂 data-dir.json 时退回默认目录 */
      }
    }
  }
  if (!dir) dir = join(base, '.liveagent')
  return { dir, config: join(dir, 'config.json') }
}

function applyLiveAgent(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(stripJsoncComments(rawText)) : {}
  if (obj.models !== undefined) return rawText
  const providers =
    obj.providers && typeof obj.providers === 'object' && !Array.isArray(obj.providers)
      ? { ...obj.providers }
      : {}
  const prev = providers.ihui && typeof providers.ihui === 'object' ? providers.ihui : null
  if (!prev && !gatewayBaseUrl && !apiKey && !model) return rawText
  const ref =
    model ||
    (prev && Array.isArray(prev.models) && prev.models[0] && prev.models[0].id) ||
    'default'
  const entry = {
    ...(prev || {}),
    name: prev && typeof prev.name === 'string' && prev.name ? prev.name : 'IHUI',
    type: 'codex',
    api: 'openai-completions',
    activeModels: prev && prev.activeModels !== undefined ? prev.activeModels : null,
    requestFormat:
      prev && typeof prev.requestFormat === 'string' && prev.requestFormat
        ? prev.requestFormat
        : 'openai-completions',
  }
  if (gatewayBaseUrl) entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) entry.apiKey = apiKey
  entry.modelOrder = [ref]
  entry.models = [
    { id: ref, displayName: ref, input: ['text'], contextWindow: 128000, maxTokens: 16000 },
  ]
  providers.ihui = entry
  obj.providers = providers
  if (!obj.defaultProvider || obj.defaultProvider === 'demo') {
    obj.defaultProvider = 'ihui'
    obj.defaultModel = ref
  }
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseLiveAgentFields(raw) {
  const obj = raw.trim() ? JSON.parse(stripJsoncComments(raw)) : {}
  const provider =
    obj.providers && obj.providers.ihui && typeof obj.providers.ihui === 'object'
      ? obj.providers.ihui
      : {}
  const models = Array.isArray(provider.models) ? provider.models : []
  const base = typeof provider.baseUrl === 'string' ? provider.baseUrl : ''
  const defModel =
    obj.defaultProvider === 'ihui' && typeof obj.defaultModel === 'string' ? obj.defaultModel : null
  return {
    model:
      defModel ||
      (models[0] && models[0].id) ||
      (Array.isArray(provider.modelOrder) && provider.modelOrder[0]) ||
      null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof provider.apiKey === 'string' ? provider.apiKey : null,
  }
}

/** DeepTutor(2026-12-20 增,第 76 家):Open DeepTutor/workspace/data/user/settings/model_catalog.json。 */
function resolveDeepTutorPath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  let root
  if (!isolated && process.platform === 'win32')
    root = join(env.LOCALAPPDATA || join(base, 'AppData', 'Local'), 'Open DeepTutor', 'workspace')
  else if (!isolated && process.platform === 'darwin')
    root = join(base, 'Library', 'Application Support', 'Open DeepTutor', 'workspace')
  else if (!isolated && env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME))
    root = join(env.XDG_CONFIG_HOME, 'Open DeepTutor', 'workspace')
  else root = join(base, '.config', 'Open DeepTutor', 'workspace')
  return join(root, 'data', 'user', 'settings', 'model_catalog.json')
}

function applyDeepTutor(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  if (!rawText.trim()) return rawText
  const obj = JSON.parse(rawText)
  obj.services = obj.services && typeof obj.services === 'object' ? obj.services : {}
  const llm = obj.services.llm && typeof obj.services.llm === 'object' ? obj.services.llm : {}
  const profiles = Array.isArray(llm.profiles) ? llm.profiles.slice() : []
  const prev = profiles.find((p) => p && typeof p === 'object' && p.id === 'llm-profile-ihui')
  const prevModel =
    prev && Array.isArray(prev.models) && prev.models[0] && typeof prev.models[0] === 'object'
      ? prev.models[0]
      : null
  const ref = model || (prevModel && (prevModel.model || prevModel.id)) || 'default'
  const entry = {
    ...(prev || {}),
    id: 'llm-profile-ihui',
    name: 'IHUI',
    binding: 'custom',
    api_version: '',
    extra_headers: {},
    api_format: 'openai_chat',
    wire_api: 'chat_completions',
  }
  if (gatewayBaseUrl) entry.base_url = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
  if (apiKey) entry.api_key = apiKey
  entry.models = [{ ...(prevModel || {}), id: 'llm-model-ihui', name: ref, model: ref }]
  llm.profiles = [
    ...profiles.filter((p) => !(p && typeof p === 'object' && p.id === 'llm-profile-ihui')),
    entry,
  ]
  llm.active_profile_id = 'llm-profile-ihui'
  llm.active_model_id = 'llm-model-ihui'
  obj.services.llm = llm
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseDeepTutorFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const llm =
    obj.services && obj.services.llm && typeof obj.services.llm === 'object' ? obj.services.llm : {}
  const profiles = Array.isArray(llm.profiles) ? llm.profiles : []
  const profile =
    profiles.find((p) => p && typeof p === 'object' && p.id === 'llm-profile-ihui') || {}
  const models = Array.isArray(profile.models) ? profile.models : []
  const activeModel =
    llm.active_profile_id === 'llm-profile-ihui'
      ? models.find((m) => m && m.id === llm.active_model_id) || models[0]
      : null
  const base = typeof profile.base_url === 'string' ? profile.base_url : ''
  return {
    model: activeModel ? activeModel.model || activeModel.id || null : null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof profile.api_key === 'string' ? profile.api_key : null,
  }
}

/** T3 Code(2026-12-20 增,第 77 家):$T3CODE_HOME 或 ~/.t3 下 userdata/settings.json 的 providerInstances.ihui。 */
function resolveT3CodePath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  let root = env.T3CODE_HOME && String(env.T3CODE_HOME).trim()
  if (root) {
    if (root === '~') root = base
    else if (root.startsWith('~/') || root.startsWith('~\\')) root = join(base, root.slice(2))
  } else root = join(base, '.t3')
  return join(root, 'userdata', 'settings.json')
}

function applyT3Code(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  const instances =
    obj.providerInstances &&
    typeof obj.providerInstances === 'object' &&
    !Array.isArray(obj.providerInstances)
      ? { ...obj.providerInstances }
      : {}
  const prev = instances.ihui && typeof instances.ihui === 'object' ? instances.ihui : null
  if (!prev && !gatewayBaseUrl && !apiKey && !model) return rawText
  const prevCfg = prev && prev.config && typeof prev.config === 'object' ? prev.config : {}
  const prevModels = Array.isArray(prevCfg.customModels) ? prevCfg.customModels : []
  const ref = model || (prevModels[0] && (prevModels[0].slug || prevModels[0].id)) || 'default'
  const prevEnv = Array.isArray(prev && prev.environment)
    ? prev.environment.filter((e) => e && typeof e === 'object')
    : []
  const env = prevEnv.map((e) => ({ ...e }))
  const setEnv = (name, value) => {
    const hit = env.find((e) => e.name === name)
    if (hit) hit.value = value
    else env.push({ name, value, sensitive: false })
  }
  const prevBase = env.find((e) => e.name === 'ANTHROPIC_BASE_URL')?.value
  const prevKey = env.find((e) => e.name === 'ANTHROPIC_AUTH_TOKEN')?.value
  const gw = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '') : prevBase
  if (gw) setEnv('ANTHROPIC_BASE_URL', gw)
  if (apiKey || prevKey) setEnv('ANTHROPIC_AUTH_TOKEN', apiKey || prevKey)
  const config = { ...prevCfg, customModels: [{ slug: ref, name: ref }] }
  instances.ihui = {
    ...(prev || {}),
    driver: 'claudeAgent',
    displayName:
      prev && typeof prev.displayName === 'string' && prev.displayName ? prev.displayName : 'IHUI',
    enabled: true,
    environment: env,
    config,
  }
  obj.providerInstances = instances
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseT3CodeFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const inst =
    obj.providerInstances &&
    obj.providerInstances.ihui &&
    typeof obj.providerInstances.ihui === 'object'
      ? obj.providerInstances.ihui
      : {}
  const env = Array.isArray(inst.environment) ? inst.environment : []
  const getEnv = (name) => {
    const hit = env.find((e) => e && e.name === name)
    return hit && typeof hit.value === 'string' ? hit.value : null
  }
  const models =
    inst.config && Array.isArray(inst.config.customModels) ? inst.config.customModels : []
  const base = getEnv('ANTHROPIC_BASE_URL')
  return {
    model: models[0] ? models[0].slug || models[0].id || null : null,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: getEnv('ANTHROPIC_AUTH_TOKEN'),
  }
}

/** OpenMausBot(2026-12-20 增,第 78 家):$OMB_DATA_DIR(绝对路径)或 ~/.openmausbot 下 config.json 的 instances.ihui。 */
function resolveOpenMausBotPath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dir =
    env.OMB_DATA_DIR && isAbsolute(String(env.OMB_DATA_DIR))
      ? String(env.OMB_DATA_DIR)
      : join(base, '.openmausbot')
  return join(dir, 'config.json')
}

function applyOpenMausBot(text, { gatewayBaseUrl, apiKey, model, home, env: envIn } = {}) {
  const rawText = text == null ? '' : String(text)
  if (!rawText.trim()) return rawText
  const obj = JSON.parse(rawText)
  // OpenMausBot 的 instances 是整套引擎名录:没有该映射时写入只带 ihui 会抹掉它的默认引擎,故拒绝改写,先运行一次 OpenMausBot 让其落盘默认引擎。
  if (!obj.instances || typeof obj.instances !== 'object' || Array.isArray(obj.instances))
    return rawText
  const instances = { ...obj.instances }
  const prev = instances.ihui && typeof instances.ihui === 'object' ? instances.ihui : null
  if (!prev && !gatewayBaseUrl && !apiKey && !model) return rawText
  const prevCfg = prev && prev.config && typeof prev.config === 'object' ? prev.config : {}
  const prevModels = Array.isArray(prevCfg.endpointModels) ? prevCfg.endpointModels : []
  const ref = model || prevModels[0] || 'default'
  const prevEnv =
    prev &&
    prev.environment &&
    typeof prev.environment === 'object' &&
    !Array.isArray(prev.environment)
      ? prev.environment
      : {}
  const env = { ...prevEnv }
  const gw = gatewayBaseUrl
    ? stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')
    : env.ANTHROPIC_BASE_URL
  const key = apiKey || env.ANTHROPIC_AUTH_TOKEN || env.ANTHROPIC_API_KEY
  if (gw) env.ANTHROPIC_BASE_URL = gw
  if (key) {
    env.ANTHROPIC_AUTH_TOKEN = key
    env.ANTHROPIC_API_KEY = key
  }
  if (model || !env.ANTHROPIC_MODEL) env.ANTHROPIC_MODEL = ref
  const dataDir = dirname(resolveOpenMausBotPath({ home, env: envIn || process.env }))
  const config = {
    ...prevCfg,
    configDir:
      typeof prevCfg.configDir === 'string' && prevCfg.configDir
        ? prevCfg.configDir
        : join(dataDir, 'providers', 'ihui'),
    requireApiKey: true,
    endpointModels: [ref],
  }
  instances.ihui = {
    ...(prev || {}),
    driver: 'claudeAgent',
    displayName:
      prev && typeof prev.displayName === 'string' && prev.displayName ? prev.displayName : 'IHUI',
    access: 'custom',
    config,
    environment: env,
  }
  obj.instances = instances
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseOpenMausBotFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const inst =
    obj.instances && obj.instances.ihui && typeof obj.instances.ihui === 'object'
      ? obj.instances.ihui
      : {}
  const env = inst.environment && typeof inst.environment === 'object' ? inst.environment : {}
  const models =
    inst.config && Array.isArray(inst.config.endpointModels) ? inst.config.endpointModels : []
  const base = typeof env.ANTHROPIC_BASE_URL === 'string' ? env.ANTHROPIC_BASE_URL : null
  return {
    model: models[0] || (typeof env.ANTHROPIC_MODEL === 'string' ? env.ANTHROPIC_MODEL : null),
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey:
      typeof env.ANTHROPIC_AUTH_TOKEN === 'string'
        ? env.ANTHROPIC_AUTH_TOKEN
        : typeof env.ANTHROPIC_API_KEY === 'string'
          ? env.ANTHROPIC_API_KEY
          : null,
  }
}

/** JetBrains Air / Air (JetBrains IDEs)(2026-12-20 增,第 79/80 家):acp.json + 同目录 ihui-opencode.json。 */
function resolveAirPaths(agentId, { home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || base !== realHome
  if (agentId === 'air-ide') {
    const dir = join(base, '.jetbrains')
    return { acp: join(dir, 'acp.json'), opencode: join(dir, 'ihui-opencode.json') }
  }
  let dir
  if (!isolated && process.platform === 'win32')
    dir = join(env.APPDATA || join(base, 'AppData', 'Roaming'), 'JetBrains', 'Air')
  else if (!isolated && process.platform === 'darwin')
    dir = join(base, 'Library', 'Application Support', 'JetBrains', 'Air')
  else if (!isolated && env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME))
    dir = join(env.XDG_CONFIG_HOME, 'JetBrains', 'Air')
  else dir = join(base, '.config', 'JetBrains', 'Air')
  return { acp: join(dir, 'acp.json'), opencode: join(dir, 'ihui-opencode.json') }
}

function applyAirOpencode(text, { gatewayBaseUrl, apiKey, model }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  const base = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')}/v1`
    : null
  if (!base && !apiKey && !model) return rawText
  const providers =
    obj.provider && typeof obj.provider === 'object' && !Array.isArray(obj.provider)
      ? { ...obj.provider }
      : {}
  const prev =
    providers.ihui && typeof providers.ihui === 'object' && !Array.isArray(providers.ihui)
      ? providers.ihui
      : {}
  const prevOpts =
    prev.options && typeof prev.options === 'object' && !Array.isArray(prev.options)
      ? prev.options
      : {}
  const prevModels =
    prev.models && typeof prev.models === 'object' && !Array.isArray(prev.models) ? prev.models : {}
  const options = { ...prevOpts }
  if (base) options.baseURL = base
  if (apiKey) options.apiKey = apiKey
  const models = { ...prevModels }
  const ref = model || Object.keys(prevModels)[0] || 'default'
  if (model || Object.keys(prevModels).length === 0)
    models[ref] = { ...(prevModels[ref] || {}), name: ref }
  providers.ihui = {
    ...prev,
    npm: '@ai-sdk/openai-compatible',
    name: 'IHUI',
    options,
    models,
  }
  obj.provider = providers
  obj.enabled_providers = ['ihui']
  obj.small_model = `ihui/${ref}`
  obj.model = `ihui/${ref}`
  obj.$schema = 'https://opencode.ai/config.json'
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function applyAirAcp(text, ocPath) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  const servers =
    obj.agent_servers && typeof obj.agent_servers === 'object' && !Array.isArray(obj.agent_servers)
      ? { ...obj.agent_servers }
      : {}
  servers.IHUI = { command: 'opencode', args: ['acp'], env: { OPENCODE_CONFIG: ocPath } }
  obj.agent_servers = servers
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseAirFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const acp = box.acp && typeof box.acp === 'object' ? box.acp : {}
  const servers =
    acp.agent_servers && typeof acp.agent_servers === 'object' ? acp.agent_servers : {}
  if (!servers.IHUI) return { model: null, baseUrl: null, apiKey: null }
  const oc = box.opencode && typeof box.opencode === 'object' ? box.opencode : {}
  const prov =
    oc.provider && oc.provider.ihui && typeof oc.provider.ihui === 'object' ? oc.provider.ihui : {}
  const opts = prov.options && typeof prov.options === 'object' ? prov.options : {}
  const modelKey =
    typeof oc.model === 'string' && oc.model.startsWith('ihui/')
      ? oc.model.slice('ihui/'.length)
      : null
  const base = typeof opts.baseURL === 'string' ? opts.baseURL : null
  return {
    model: modelKey,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof opts.apiKey === 'string' ? opts.apiKey : null,
  }
}

function readAirCombinedRaw(agentId, home, env) {
  const paths = resolveAirPaths(agentId, { home, env })
  if (!existsSync(paths.acp)) return null
  try {
    const acp = JSON.parse(readFileSync(paths.acp, 'utf8'))
    let opencode = {}
    if (existsSync(paths.opencode)) opencode = JSON.parse(readFileSync(paths.opencode, 'utf8'))
    return JSON.stringify({ acp, opencode })
  } catch {
    return null
  }
}

/** Cline (CLI)(2026-12-20 增,第 81 家):$CLINE_DIR 或 ~/.cline,data 默认 <dir>/data($CLINE_DATA_DIR 可覆盖)下 settings/providers.json + models.json,以及可选 globalState.json/secrets.json。 */
function resolveClineCliPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dirRaw =
    env.CLINE_DIR && String(env.CLINE_DIR).trim()
      ? String(env.CLINE_DIR).trim()
      : join(base, '.cline')
  const dir =
    dirRaw === '~'
      ? base
      : dirRaw.startsWith('~/') || dirRaw.startsWith('~\\')
        ? join(base, dirRaw.slice(2))
        : dirRaw
  const dataRaw =
    env.CLINE_DATA_DIR && String(env.CLINE_DATA_DIR).trim()
      ? String(env.CLINE_DATA_DIR).trim()
      : join(dir, 'data')
  const data =
    dataRaw === '~'
      ? base
      : dataRaw.startsWith('~/') || dataRaw.startsWith('~\\')
        ? join(base, dataRaw.slice(2))
        : dataRaw
  return {
    providers: join(data, 'settings', 'providers.json'),
    models: join(data, 'settings', 'models.json'),
    state: join(data, 'globalState.json'),
    secrets: join(data, 'secrets.json'),
  }
}

const CLINE_CLI_SLOT = 'openai-compatible'

function applyClineCliProviders(text, { gatewayBaseUrl, apiKey, model, fast }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : { version: 1, modes: {}, providers: {} }
  if (!gatewayBaseUrl && !apiKey && !model && fast === undefined) return rawText
  if (obj.version === undefined) obj.version = 1
  if (!obj.modes || typeof obj.modes !== 'object' || Array.isArray(obj.modes)) obj.modes = {}
  const providers =
    obj.providers && typeof obj.providers === 'object' && !Array.isArray(obj.providers)
      ? { ...obj.providers }
      : {}
  const prev =
    providers[CLINE_CLI_SLOT] && typeof providers[CLINE_CLI_SLOT] === 'object'
      ? providers[CLINE_CLI_SLOT]
      : {}
  const prevSettings =
    prev.settings && typeof prev.settings === 'object' && !Array.isArray(prev.settings)
      ? prev.settings
      : {}
  const settings = { ...prevSettings }
  settings.provider = CLINE_CLI_SLOT
  const base = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')}/v1`
    : null
  if (base) settings.baseUrl = base
  if (apiKey) settings.apiKey = apiKey
  const ref = model || settings.model
  if (ref) settings.model = ref
  const headers =
    settings.headers && typeof settings.headers === 'object' && !Array.isArray(settings.headers)
      ? { ...settings.headers }
      : {}
  if (!Object.keys(headers).some((k) => k.toLowerCase() === 'user-agent'))
    headers['User-Agent'] = 'cline'
  if (fast === true) {
    if (!Object.keys(headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()))
      headers[FAST_HEADER_NAME] = '1'
  } else if (fast === false) {
    for (const k of Object.keys(headers)) {
      if (k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()) delete headers[k]
    }
  }
  settings.headers = headers
  providers[CLINE_CLI_SLOT] = {
    ...prev,
    settings,
    updatedAt: new Date().toISOString(),
    tokenSource: prev.tokenSource || 'manual',
  }
  obj.providers = providers
  obj.lastUsedProvider = CLINE_CLI_SLOT
  const out = `${JSON.stringify(obj, null, 2)}\n`
  // updatedAt 每次不同:按内容等价判断幂等(去掉 updatedAt 后比较)
  if (rawText.trim()) {
    try {
      const strip = (o) =>
        JSON.stringify({
          ...o,
          providers: Object.fromEntries(
            Object.entries(o.providers || {}).map(([k, v]) => [k, { ...v, updatedAt: undefined }]),
          ),
        })
      if (strip(JSON.parse(rawText)) === strip(obj)) return rawText
    } catch {
      /* ignore */
    }
  }
  return out
}

function applyClineCliModels(text, { gatewayBaseUrl, model }) {
  const rawText = text == null ? '' : String(text)
  const obj = rawText.trim() ? JSON.parse(rawText) : { version: 1, providers: {} }
  const base = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')}/v1`
    : null
  if (!base && !model) return rawText
  if (obj.version === undefined) obj.version = 1
  const providers =
    obj.providers && typeof obj.providers === 'object' && !Array.isArray(obj.providers)
      ? { ...obj.providers }
      : {}
  const prev =
    providers[CLINE_CLI_SLOT] && typeof providers[CLINE_CLI_SLOT] === 'object'
      ? providers[CLINE_CLI_SLOT]
      : {}
  const prevProvider = prev.provider && typeof prev.provider === 'object' ? prev.provider : {}
  const prevModels =
    prev.models && typeof prev.models === 'object' && !Array.isArray(prev.models) ? prev.models : {}
  const ref = model || prevProvider.defaultModelId || Object.keys(prevModels)[0]
  if (!ref) return rawText
  const wantProvider = {
    ...prevProvider,
    name: 'IHUI',
    ...(base ? { baseUrl: base } : {}),
    defaultModelId: ref,
  }
  const wantModel = {
    ...(prevModels[ref] && typeof prevModels[ref] === 'object' ? prevModels[ref] : {}),
    id: ref,
    name: ref,
  }
  if (!Array.isArray(wantModel.capabilities)) wantModel.capabilities = ['streaming', 'tools']
  providers[CLINE_CLI_SLOT] = { ...prev, provider: wantProvider, models: { [ref]: wantModel } }
  obj.providers = providers
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function applyClineCliState(text, { gatewayBaseUrl, model }) {
  const rawText = text == null ? '' : String(text)
  const base = gatewayBaseUrl
    ? `${stripTrailingSlash(gatewayBaseUrl).replace(/\/v1$/, '')}/v1`
    : null
  if (!base && !model) return rawText
  if (!rawText.trim()) return rawText
  const obj = JSON.parse(rawText)
  obj.actModeApiProvider = 'openai'
  obj.planModeApiProvider = 'openai'
  if (model) {
    obj.actModeOpenAiModelId = model
    obj.planModeOpenAiModelId = model
  }
  if (base) obj.openAiBaseUrl = base
  obj.openAiHeaders = {
    ...(obj.openAiHeaders && typeof obj.openAiHeaders === 'object' ? obj.openAiHeaders : {}),
    'User-Agent': 'cline',
  }
  delete obj.actModeOpenAiModelInfo
  delete obj.planModeOpenAiModelInfo
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function applyClineCliSecrets(text, { apiKey }) {
  const rawText = text == null ? '' : String(text)
  if (!apiKey) return rawText
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  obj.openAiApiKey = apiKey
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseClineCliFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const providersDoc = box.providers && typeof box.providers === 'object' ? box.providers : {}
  const providers =
    providersDoc.providers && typeof providersDoc.providers === 'object'
      ? providersDoc.providers
      : {}
  const entry =
    providers[CLINE_CLI_SLOT] && typeof providers[CLINE_CLI_SLOT] === 'object'
      ? providers[CLINE_CLI_SLOT]
      : {}
  const settings = entry.settings && typeof entry.settings === 'object' ? entry.settings : {}
  const base = typeof settings.baseUrl === 'string' ? settings.baseUrl : null
  const headers = settings.headers && typeof settings.headers === 'object' ? settings.headers : {}
  const fast = Object.keys(headers).some(
    (k) =>
      k.toLowerCase() === FAST_HEADER_NAME.toLowerCase() &&
      String(headers[k]) !== '' &&
      String(headers[k]) !== '0',
  )
  const modelsDoc = box.models && typeof box.models === 'object' ? box.models : {}
  const mModels =
    modelsDoc.providers && typeof modelsDoc.providers === 'object' ? modelsDoc.providers : {}
  const mEntry =
    mModels[CLINE_CLI_SLOT] && typeof mModels[CLINE_CLI_SLOT] === 'object'
      ? mModels[CLINE_CLI_SLOT]
      : {}
  const defId =
    mEntry.provider && typeof mEntry.provider.defaultModelId === 'string'
      ? mEntry.provider.defaultModelId
      : null
  return {
    model: typeof settings.model === 'string' && settings.model ? settings.model : defId,
    baseUrl: base ? base.replace(/\/v1$/, '') : null,
    apiKey: typeof settings.apiKey === 'string' ? settings.apiKey : null,
    fast,
    tiers: emptyTiers(),
  }
}

function readClineCliCombinedRaw(home, env) {
  const paths = resolveClineCliPaths({ home, env })
  if (!existsSync(paths.providers)) return null
  try {
    const providers = JSON.parse(readFileSync(paths.providers, 'utf8'))
    const models = existsSync(paths.models) ? JSON.parse(readFileSync(paths.models, 'utf8')) : {}
    return JSON.stringify({ providers, models })
  } catch {
    return null
  }
}

/** Paseo(2026-12-20 增,第 83 家):$PASEO_HOME 或 ~/.paseo 下 config.json 的 agents.providers.claude.additionalModels;网关由 Claude Code 承载。 */
const PASEO_MARK = 'Via IHUI'

function paseoIsOurs(e) {
  const d = e && typeof e.description === 'string' ? e.description : ''
  return d === PASEO_MARK || d.endsWith(` · ${PASEO_MARK}`)
}

function applyPaseo(text, { model }) {
  const rawText = text == null ? '' : String(text)
  if (!model) return rawText
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  if (!obj.agents || typeof obj.agents !== 'object' || Array.isArray(obj.agents)) obj.agents = {}
  if (
    !obj.agents.providers ||
    typeof obj.agents.providers !== 'object' ||
    Array.isArray(obj.agents.providers)
  )
    obj.agents.providers = {}
  if (
    !obj.agents.providers.claude ||
    typeof obj.agents.providers.claude !== 'object' ||
    Array.isArray(obj.agents.providers.claude)
  )
    obj.agents.providers.claude = {}
  const claude = obj.agents.providers.claude
  const prev = Array.isArray(claude.additionalModels)
    ? claude.additionalModels.filter((e) => e && typeof e === 'object')
    : []
  const kept = prev.filter((e) => !paseoIsOurs(e))
  if (!kept.some((e) => e.id === model))
    kept.push({ id: model, label: model, description: PASEO_MARK })
  claude.additionalModels = kept
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parsePaseoFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const claude =
    obj?.agents?.providers?.claude && typeof obj.agents.providers.claude === 'object'
      ? obj.agents.providers.claude
      : {}
  const list = Array.isArray(claude.additionalModels) ? claude.additionalModels : []
  const mine = list.find((e) => paseoIsOurs(e) && typeof e.id === 'string')
  return {
    model: mine ? mine.id : null,
    baseUrl: null,
    apiKey: null,
    fast: false,
    tiers: emptyTiers(),
  }
}

/** Kiro Crew(2026-12-20 增,第 84 家):$KIROCREW_HOME 或 ~/.kiro/crew 下 config.json 的 agent.acp_backend / member_acp_backend;网关由其连接的 OpenCode 承载。 */
function resolveKiroCrewPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dirRaw =
    env.KIROCREW_HOME && String(env.KIROCREW_HOME).trim() ? String(env.KIROCREW_HOME).trim() : ''
  const dir = dirRaw
    ? dirRaw === '~'
      ? base
      : dirRaw.startsWith('~/') || dirRaw.startsWith('~\\')
        ? join(base, dirRaw.slice(2))
        : dirRaw
    : join(base, '.kiro', 'crew')
  return { config: join(dir, 'config.json'), local: join(dir, 'config.local.json') }
}

function kiroCrewPinned({ home, env }) {
  const paths = resolveKiroCrewPaths({ home, env })
  if (!existsSync(paths.local)) return false
  try {
    const local = JSON.parse(readFileSync(paths.local, 'utf8'))
    return Boolean(
      local &&
      typeof local === 'object' &&
      local.agent &&
      typeof local.agent === 'object' &&
      Object.prototype.hasOwnProperty.call(local.agent, 'acp_backend'),
    )
  } catch {
    return false
  }
}

function applyKiroCrew(text, { home, env }) {
  const rawText = text == null ? '' : String(text)
  if (kiroCrewPinned({ home, env })) return rawText
  const obj = rawText.trim() ? JSON.parse(rawText) : {}
  if (!obj.agent || typeof obj.agent !== 'object' || Array.isArray(obj.agent)) obj.agent = {}
  obj.agent.acp_backend = 'opencode'
  obj.agent.member_acp_backend = 'opencode'
  const out = `${JSON.stringify(obj, null, 2)}\n`
  return out === rawText ? rawText : out
}

function parseKiroCrewFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const backend =
    obj.agent && typeof obj.agent.acp_backend === 'string' ? obj.agent.acp_backend : null
  return {
    model: backend === 'opencode' ? 'opencode' : null,
    baseUrl: null,
    apiKey: null,
    fast: false,
    tiers: emptyTiers(),
  }
}

/** GitHub Copilot 桌面 App(2026-12-20 增,第 87 家):$COPILOT_HOME/~/.copilot 下 data.db 的 model_providers + provider_models 表,行 id=magpie,settings_json 用 authKind=none + Authorization 头携带 Key,模型行 id=magpie:<模型>;需重启 App。 */
function readCopilotAppFields(dbPath) {
  if (!existsSync(dbPath)) return null
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const row = db
      .prepare('SELECT name, type, settings_json, account_id FROM model_providers WHERE id = ?')
      .get('magpie')
    if (!row) return { baseUrl: null, apiKey: null, model: null, fast: false, tiers: emptyTiers() }
    let settings = {}
    try {
      const parsed = JSON.parse(String(row.settings_json || '{}'))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) settings = parsed
    } catch {
      // settings_json 非法时回空对象,不阻断读状态
    }
    let apiKey = null
    try {
      const headers = JSON.parse(String(settings.headersJson || '{}'))
      const authKey =
        headers && typeof headers === 'object'
          ? Object.keys(headers).find((k) => k.toLowerCase() === 'authorization')
          : null
      const authVal = authKey ? String(headers[authKey]) : ''
      if (/^Bearer\s+/i.test(authVal)) apiKey = authVal.replace(/^Bearer\s+/i, '')
    } catch {
      // headersJson 非法时不给 Key
    }
    let model = null
    try {
      const m = db
        .prepare(
          "SELECT model_id FROM provider_models WHERE provider_id = ? AND id LIKE 'magpie:%' ORDER BY id LIMIT 1",
        )
        .get('magpie')
      if (m && m.model_id) model = String(m.model_id)
    } catch {
      // 模型表缺失时不报模型
    }
    return {
      baseUrl: typeof settings.baseUrl === 'string' ? settings.baseUrl : null,
      apiKey,
      model,
      fast: false,
      tiers: emptyTiers(),
    }
  } finally {
    db.close()
  }
}

function applyCopilotAppDb(dbPath, { gatewayBaseUrl, apiKey, model }) {
  if (!existsSync(dbPath))
    throw new Error('GitHub Copilot 桌面 App 尚未生成数据库(data.db 不存在):先启动一次 App 再接入')
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const have = db
      .prepare('SELECT name, type, settings_json, account_id FROM model_providers WHERE id = ?')
      .get('magpie')
    if (have && have.account_id != null)
      throw new Error('GitHub Copilot 的 magpie provider 属于某个登录账号,拒绝改写')
    let cur = {}
    if (have && have.settings_json) {
      try {
        const parsed = JSON.parse(String(have.settings_json))
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new Error('settings_json 不是对象')
        cur = parsed
      } catch {
        throw new Error('GitHub Copilot 的 magpie settings_json 无法识别,拒绝改写')
      }
    }
    let headers = {}
    if (cur.headersJson != null) {
      if (typeof cur.headersJson !== 'string')
        throw new Error('GitHub Copilot 的 headersJson 不是字符串,拒绝改写')
      if (cur.headersJson.trim()) {
        try {
          const parsed = JSON.parse(cur.headersJson)
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
            throw new Error('headersJson 不是对象')
          headers = parsed
        } catch {
          throw new Error('GitHub Copilot 的 headersJson 无法识别,拒绝改写')
        }
      }
    }
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl || '')}/v1`
    const auth = `Bearer ${apiKey || ''}`
    for (const k of Object.keys(headers)) {
      if (k !== 'Authorization' && k.toLowerCase() === 'authorization') delete headers[k]
    }
    headers.Authorization = auth
    const nextSettings = {
      ...cur,
      baseUrl,
      wireApi: 'completions',
      authKind: 'none',
      headersJson: JSON.stringify(headers),
    }
    const nextSettingsText = JSON.stringify(nextSettings)
    const wantModel = model ? String(model) : null
    // 先找现有模型行,判断是否需要变更
    let rows = []
    try {
      rows = db
        .prepare(
          'SELECT id, model_id, display_name, max_prompt_tokens, max_output_tokens, supported_reasoning_efforts, supports_vision FROM provider_models WHERE provider_id = ?',
        )
        .all('magpie')
    } catch {
      throw new Error('GitHub Copilot 的 provider_models 表结构无法识别,拒绝改写')
    }
    const theirModels = new Set(
      rows.filter((r) => !String(r.id).startsWith('magpie:')).map((r) => String(r.model_id)),
    )
    const ourRows = rows.filter((r) => String(r.id).startsWith('magpie:'))
    const keepId = wantModel && !theirModels.has(wantModel) ? `magpie:${wantModel}` : null
    const stale = ourRows.filter((r) => r.id !== keepId)
    const existingKeep = keepId ? ourRows.find((r) => r.id === keepId) : null
    const existingMatches =
      existingKeep &&
      existingKeep.model_id === wantModel &&
      existingKeep.display_name === wantModel &&
      existingKeep.supports_vision === 0 &&
      existingKeep.max_prompt_tokens == null &&
      existingKeep.max_output_tokens == null &&
      existingKeep.supported_reasoning_efforts == null
    const settingsSame =
      Boolean(have) && have.type === 'custom' && String(have.settings_json) === nextSettingsText
    if (settingsSame && stale.length === 0 && (!keepId || existingMatches))
      return { changed: false }
    db.exec('BEGIN IMMEDIATE')
    try {
      if (!have) {
        db.prepare(
          "INSERT INTO model_providers (id, name, type, settings_json) VALUES (?, 'magpie', 'custom', ?)",
        ).run('magpie', nextSettingsText)
      } else if (have.type !== 'custom' || String(have.settings_json) !== nextSettingsText) {
        db.prepare(
          "UPDATE model_providers SET type = 'custom', settings_json = ? WHERE id = ?",
        ).run(nextSettingsText, 'magpie')
      }
      for (const r of stale) db.prepare('DELETE FROM provider_models WHERE id = ?').run(r.id)
      if (keepId) {
        if (!existingKeep) {
          db.prepare(
            'INSERT INTO provider_models (id, provider_id, model_id, display_name, max_prompt_tokens, max_output_tokens, supported_reasoning_efforts, supports_vision) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          ).run(keepId, 'magpie', wantModel, wantModel, null, null, null, 0)
        } else if (!existingMatches) {
          db.prepare(
            'UPDATE provider_models SET model_id = ?, display_name = ?, max_prompt_tokens = ?, max_output_tokens = ?, supported_reasoning_efforts = ?, supports_vision = ? WHERE id = ?',
          ).run(wantModel, wantModel, null, null, null, 0, keepId)
        }
      }
      db.exec('COMMIT')
    } catch (e) {
      try {
        db.exec('ROLLBACK')
      } catch {
        // 回滚失败时保留原始错误
      }
      throw e
    }
    return { changed: true }
  } finally {
    db.close()
  }
}

/** Wox(2026-12-20 增,第 86 家):~/.wox/wox-user/wox.db(或 ~/.wox/.userdata.location 指向目录)的 wox_settings 表 AIProviders 行,JSON 数组里维护 Name=magpie 的 provider(Host=<网关>/v1,ApiKey=网关 Key);运行中的 Wox 需重启。 */
function resolveWoxDbPath({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dir = join(base, '.wox')
  let data = join(dir, 'wox-user')
  try {
    let loc = readFileSync(join(dir, '.userdata.location'), 'utf8').replace(/[\r\n]/g, '')
    if (loc.startsWith('~') && (loc.length === 1 || loc[1] === '/' || loc[1] === '\\'))
      loc = join(base, loc.slice(1))
    if (loc && !loc.startsWith('~') && isAbsolute(loc)) data = loc
  } catch {
    // 无 .userdata.location 时用默认 wox-user 目录
  }
  return join(data, 'wox.db')
}

function loadNodeSqlite() {
  const require = createRequire(import.meta.url)
  return require('node:sqlite').DatabaseSync
}

function readWoxFields(dbPath) {
  if (!existsSync(dbPath)) return null
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const row = db.prepare('SELECT value FROM wox_settings WHERE key = ?').get('AIProviders')
    if (!row) return { baseUrl: null, apiKey: null, model: null, fast: false, tiers: emptyTiers() }
    const list = row.value ? JSON.parse(String(row.value)) : []
    const arr = Array.isArray(list) ? list : []
    const hit = arr.find((p) => p && p.Name === 'magpie' && !p.Alias)
    if (!hit) return { baseUrl: null, apiKey: null, model: null, fast: false, tiers: emptyTiers() }
    return {
      baseUrl: typeof hit.Host === 'string' && hit.Host ? hit.Host : null,
      apiKey: typeof hit.ApiKey === 'string' && hit.ApiKey ? hit.ApiKey : null,
      model: null,
      fast: false,
      tiers: emptyTiers(),
    }
  } finally {
    db.close()
  }
}

function applyWoxDb(dbPath, { gatewayBaseUrl, apiKey }) {
  if (!existsSync(dbPath)) throw new Error('Wox 尚未生成配置(wox.db 不存在):先启动一次 Wox 再接入')
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    // 先验证表结构,缺表时 node:sqlite 会抛错,由调用方转为错误说明
    const row = db.prepare('SELECT value FROM wox_settings WHERE key = ?').get('AIProviders')
    let list = []
    if (row && row.value) {
      const parsed = JSON.parse(String(row.value))
      if (!Array.isArray(parsed)) throw new Error('Wox AIProviders 行不是 JSON 数组,拒绝改写')
      list = parsed
    }
    const next = list.map((p) => (p && typeof p === 'object' ? { ...p } : p))
    const idx = next.findIndex((p) => p && p.Name === 'magpie' && !p.Alias)
    const existing = idx >= 0 ? next[idx] : {}
    const host = `${stripTrailingSlash(gatewayBaseUrl || '')}/v1`
    const entry = { ...existing, Name: 'magpie', Alias: existing.Alias ?? '' }
    if (gatewayBaseUrl) entry.Host = host
    if (apiKey) entry.ApiKey = apiKey
    if (idx >= 0) next[idx] = entry
    else next.push({ Name: 'magpie', Alias: '', ApiKey: apiKey || '', Host: host })
    const newValue = JSON.stringify(next)
    const oldValue = row && row.value != null ? String(row.value) : null
    if (oldValue === newValue) return { changed: false }
    const now = new Date().toISOString()
    if (row) {
      db.prepare('UPDATE wox_settings SET value = ? WHERE key = ?').run(newValue, 'AIProviders')
    } else {
      db.prepare('INSERT INTO wox_settings (key, value) VALUES (?, ?)').run('AIProviders', newValue)
    }
    return { changed: true, now }
  } finally {
    db.close()
  }
}

/** PopAgent(第 111 家)/ Tinycast(第 112 家):macOS 系统偏好域里的 JSON 数据。
 * PopAgent: domain ai.popagent.app, key providerSettings.document, {version:1, instances:[...]};
 * Tinycast: domain com.abueammar.tinycast, key aiConnections, JSON 数组。
 * 通过 macOS `defaults export/write ... -data <hex>` 读写;非 macOS 无默认命令时返回提示不报错。
 * 两者 Key 都在系统钥匙串(本工具不碰),这里写 authKind apiKey/自定义端点并提示在应用里填一次 Key。 */
function runDefaults(env, binKey, args) {
  const override = env[binKey]
  let cmd = 'defaults'
  let fullArgs = args
  if (override) {
    const v = String(override)
    if (/\.(?:mjs|cjs|js)$/i.test(v)) {
      cmd = process.execPath
      fullArgs = [v, ...args]
    } else {
      cmd = v
    }
  }
  try {
    const res = spawnSync(cmd, fullArgs, {
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, ...env },
    })
    if (res.error) return { ok: false, error: res.error.message }
    if (res.status !== 0)
      return { ok: false, error: (res.stderr || res.stdout || `exit ${res.status}`).trim() }
    return { ok: true, stdout: res.stdout || '' }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

function defaultsReadData(env, binKey, domain, key) {
  if (process.platform !== 'darwin' && !env[binKey]) return null
  const exported = runDefaults(env, binKey, ['export', domain, '-'])
  if (!exported.ok) return null
  const re = new RegExp(
    `<key>${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</key>\\s*<data>([^<]*)</data>`,
  )
  const m = re.exec(exported.stdout)
  if (!m) return null
  const b64 = (m[1] || '').replace(/\s+/g, '')
  if (!b64) return ''
  try {
    return Buffer.from(b64, 'base64').toString('utf8')
  } catch {
    return null
  }
}

function defaultsWriteData(env, binKey, domain, key, text) {
  const hex = Buffer.from(String(text), 'utf8').toString('hex')
  return runDefaults(env, binKey, ['write', domain, key, '-data', hex])
}

const POPAGENT_DOMAIN = 'ai.popagent.app'
const POPAGENT_DOC_KEY = 'providerSettings.document'
const POPAGENT_ID = '49485549-4800-4000-8000-494855494855'

function readPopAgentDoc(env) {
  const raw = defaultsReadData(env, 'POPAGENT_DEFAULTS_BIN', POPAGENT_DOMAIN, POPAGENT_DOC_KEY)
  if (raw == null) return null
  try {
    const obj = raw.trim() ? JSON.parse(raw) : { instances: [], version: 1 }
    if (!obj || typeof obj !== 'object') return null
    if (!Array.isArray(obj.instances)) obj.instances = []
    return obj
  } catch {
    return null
  }
}

function popAgentFindOurs(doc) {
  if (!doc || !Array.isArray(doc.instances)) return null
  return (
    doc.instances.find(
      (x) => x && typeof x === 'object' && (x.id === POPAGENT_ID || x.displayName === 'IHUI'),
    ) || null
  )
}

function readPopAgentFields(env) {
  if (process.platform !== 'darwin' && !env.POPAGENT_DEFAULTS_BIN) return null
  const doc = readPopAgentDoc(env)
  const ours = popAgentFindOurs(doc)
  if (!ours) return null
  return {
    baseUrl: typeof ours.baseURL === 'string' ? ours.baseURL : null,
    apiKey: null,
    model:
      Array.isArray(ours.modelIDs) && typeof ours.modelIDs[0] === 'string'
        ? ours.modelIDs[0]
        : null,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyPopAgent(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('popagent', { home: base, env })
  const before = readAgentState('popagent', { home: base, env })
  const result = {
    agent: 'popagent',
    label: AGENT_LABELS.popagent,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'PopAgent 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  if (process.platform !== 'darwin' && !env.POPAGENT_DEFAULTS_BIN) {
    result.notes.push('PopAgent 仅支持 macOS(系统偏好域 ai.popagent.app),当前系统未写入')
    return result
  }
  try {
    if (!gatewayBaseUrl) throw new Error('缺少网关地址')
    let targetModel = opts.model
    if (!targetModel) {
      const fields = readPopAgentFields(env)
      if (fields?.model) targetModel = fields.model
    }
    if (!targetModel) throw new Error('缺少模型')
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const doc = readPopAgentDoc(env) || { instances: [], version: 1 }
    const idx = doc.instances.findIndex(
      (x) => x && typeof x === 'object' && (x.id === POPAGENT_ID || x.displayName === 'IHUI'),
    )
    const prev = idx >= 0 ? doc.instances[idx] : null
    const now = Math.floor((Date.now() - 978307200000) / 1000)
    const entry = {
      ...(prev || {}),
      sourceID: 'custom',
      id: prev?.id || POPAGENT_ID,
      displayName: prev?.displayName || 'IHUI',
      baseURL: baseUrl,
      authKind: 'apiKey',
      modelIDs: [targetModel],
      modelAliases:
        prev?.modelAliases && typeof prev.modelAliases === 'object' ? prev.modelAliases : {},
      supportsThinking: Boolean(prev?.supportsThinking),
      thinkingSupport: prev?.thinkingSupport || 'automatic',
      imageSupport: prev?.imageSupport || 'automatic',
      isEnabled: true,
      createdAt: prev?.createdAt || now,
    }
    if (idx >= 0) doc.instances[idx] = entry
    else doc.instances.push(entry)
    if (!doc.version) doc.version = 1
    const nextDoc = JSON.stringify(doc)
    const prevRaw = defaultsReadData(
      env,
      'POPAGENT_DEFAULTS_BIN',
      POPAGENT_DOMAIN,
      POPAGENT_DOC_KEY,
    )
    let same = false
    if (prevRaw != null) {
      try {
        const prevDoc = prevRaw.trim() ? JSON.parse(prevRaw) : null
        same = prevDoc && JSON.stringify(prevDoc) === nextDoc
      } catch {
        same = false
      }
    }
    if (same) {
      result.notes.push('PopAgent:已指向网关,无需改动')
      return result
    }
    result.changed = true
    if (opts.dryRun) {
      result.notes.push(
        '[dry-run] 将写 PopAgent 偏好域 ai.popagent.app 的 providerSettings.document',
      )
      return result
    }
    const wrote = defaultsWriteData(
      env,
      'POPAGENT_DEFAULTS_BIN',
      POPAGENT_DOMAIN,
      POPAGENT_DOC_KEY,
      nextDoc,
    )
    if (!wrote.ok) throw new Error(`写入 PopAgent 偏好失败: ${wrote.error || ''}`)
    result.after = readAgentState('popagent', { home: base, env })
    result.notes.push(
      'PopAgent:已写默认偏好域的 providerSettings.document(displayName=IHUI,authKind=apiKey);请在 PopAgent 里为该提供方填一次网关 Key(存系统钥匙串),并完全退出后重开 PopAgent',
    )
    if (!apiKey) result.notes.push('未提供 Key:PopAgent 的 Key 存在系统钥匙串,请在应用内填写')
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`PopAgent:${msg}`)
    return result
  }
}

const TINYCAST_DOMAIN = 'com.abueammar.tinycast'
const TINYCAST_KEY = 'aiConnections'
const TINYCAST_ID = '49485549-4800-4000-8000-494855494855'

function readTinycastList(env) {
  const raw = defaultsReadData(env, 'TINYCAST_DEFAULTS_BIN', TINYCAST_DOMAIN, TINYCAST_KEY)
  if (raw == null) return null
  try {
    const arr = raw.trim() ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : null
  } catch {
    return null
  }
}

function tinycastFindOurs(list) {
  if (!Array.isArray(list)) return null
  return (
    list.find((x) => x && typeof x === 'object' && (x.id === TINYCAST_ID || x.name === 'IHUI')) ||
    null
  )
}

function readTinycastFields(env) {
  if (process.platform !== 'darwin' && !env.TINYCAST_DEFAULTS_BIN) return null
  const list = readTinycastList(env)
  const ours = tinycastFindOurs(list)
  if (!ours) return null
  return {
    baseUrl: typeof ours.baseURL === 'string' ? ours.baseURL : null,
    apiKey: null,
    model: Array.isArray(ours.models) && typeof ours.models[0] === 'string' ? ours.models[0] : null,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyTinycast(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('tinycast', { home: base, env })
  const before = readAgentState('tinycast', { home: base, env })
  const result = {
    agent: 'tinycast',
    label: AGENT_LABELS.tinycast,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Tinycast 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  if (process.platform !== 'darwin' && !env.TINYCAST_DEFAULTS_BIN) {
    result.notes.push('Tinycast 仅支持 macOS(系统偏好域 com.abueammar.tinycast),当前系统未写入')
    return result
  }
  try {
    if (!gatewayBaseUrl) throw new Error('缺少网关地址')
    let targetModel = opts.model
    if (!targetModel) {
      const fields = readTinycastFields(env)
      if (fields?.model) targetModel = fields.model
    }
    if (!targetModel) throw new Error('缺少模型')
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const list = readTinycastList(env) || []
    const idx = list.findIndex(
      (x) => x && typeof x === 'object' && (x.id === TINYCAST_ID || x.name === 'IHUI'),
    )
    const prev = idx >= 0 ? list[idx] : null
    const entry = {
      ...(prev || {}),
      id: prev?.id || TINYCAST_ID,
      name: prev?.name || 'IHUI',
      provider: 'openAICompatible',
      baseURL: baseUrl,
      models: [targetModel],
      visionModels: Array.isArray(prev?.visionModels) ? prev.visionModels : [],
      reasoningOptions:
        prev?.reasoningOptions && typeof prev.reasoningOptions === 'object'
          ? prev.reasoningOptions
          : {},
    }
    const nextList = list.slice()
    if (idx >= 0) nextList[idx] = entry
    else nextList.push(entry)
    const nextDoc = JSON.stringify(nextList)
    const prevRaw = defaultsReadData(env, 'TINYCAST_DEFAULTS_BIN', TINYCAST_DOMAIN, TINYCAST_KEY)
    let same = false
    if (prevRaw != null) {
      try {
        const prevParsed = prevRaw.trim() ? JSON.parse(prevRaw) : null
        same = Array.isArray(prevParsed) && JSON.stringify(prevParsed) === nextDoc
      } catch {
        same = false
      }
    }
    if (same) {
      result.notes.push('Tinycast:已指向网关,无需改动')
      return result
    }
    result.changed = true
    if (opts.dryRun) {
      result.notes.push('[dry-run] 将写 Tinycast 偏好域 com.abueammar.tinycast 的 aiConnections')
      return result
    }
    const wrote = defaultsWriteData(
      env,
      'TINYCAST_DEFAULTS_BIN',
      TINYCAST_DOMAIN,
      TINYCAST_KEY,
      nextDoc,
    )
    if (!wrote.ok) throw new Error(`写入 Tinycast 偏好失败: ${wrote.error || ''}`)
    result.after = readAgentState('tinycast', { home: base, env })
    result.notes.push(
      'Tinycast:已写偏好域的 aiConnections(name=IHUI,provider=openAICompatible);请在 Tinycast 设置里为该连接填一次网关 Key(存系统钥匙串),并重启 Tinycast 或重开 Settings 使其重读',
    )
    if (!apiKey) result.notes.push('未提供 Key:Tinycast 的 Key 存在系统钥匙串,请在应用内填写')
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Tinycast:${msg}`)
    return result
  }
}

/** Shelley(2026-12-20 增,第 110 家):模型存在它自己的数据库里,只能经本地 Unix socket HTTP API 维护
 * ($SHELLEY_SOCKET 或 $XDG_CONFIG_HOME/shelley / ~/.config/shelley 的 shelley.sock..shelley-5.sock)。
 * 自定义模型 openai/provider_type endpoint=<网关根>/v1,默认 profile 的 model 指向它。未运行时返回提示不报错。 */
function shelleySocketPaths(home, env) {
  if (env.SHELLEY_SOCKET) return [String(env.SHELLEY_SOCKET)]
  const dir = env.XDG_CONFIG_HOME
    ? join(String(env.XDG_CONFIG_HOME), 'shelley')
    : join(home, '.config', 'shelley')
  const out = [join(dir, 'shelley.sock')]
  for (let i = 2; i <= 5; i += 1) out.push(join(dir, `shelley-${i}.sock`))
  return out
}

function shelleyLiveSockets(home, env) {
  return shelleySocketPaths(home, env).filter((s) => existsSync(s))
}

function shelleyCall(home, env, method, path, body) {
  for (const socket of shelleyLiveSockets(home, env)) {
    const res = httpJsonSync(method, `http://localhost${path}`, { body, timeoutSec: 1, socket })
    if (res.ok) return { ok: true, data: res.data, text: res.text, socket }
  }
  return { ok: false, error: 'down' }
}

function shelleyFindOurs(models) {
  if (!Array.isArray(models)) return null
  return models.find((m) => m && typeof m === 'object' && m.display_name === 'IHUI') || null
}

function readShelleyFields(home, env) {
  if (shelleyLiveSockets(home, env).length === 0) return null
  const listed = shelleyCall(home, env, 'GET', '/api/custom-models')
  if (!listed.ok) return null
  const ours = shelleyFindOurs(listed.data)
  if (!ours) return null
  let model = null
  try {
    const profiles = shelleyCall(home, env, 'GET', '/api/profiles')
    if (profiles.ok && Array.isArray(profiles.data)) {
      const def = profiles.data.find((p) => p && p.default === true)
      if (def && def.model === ours.model_id)
        model = typeof ours.model_name === 'string' ? ours.model_name : null
    }
  } catch {
    /* 读 profile 失败只少 model 字段 */
  }
  return {
    baseUrl: typeof ours.endpoint === 'string' ? ours.endpoint : null,
    apiKey: null,
    model,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyShelley(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('shelley', { home: base, env })
  const before = readAgentState('shelley', { home: base, env })
  const result = {
    agent: 'shelley',
    label: AGENT_LABELS.shelley,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Shelley 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    let targetModel = opts.model
    if (!targetModel) {
      const fields = readShelleyFields(base, env)
      if (fields?.model) targetModel = fields.model
    }
    if (!targetModel) throw new Error('缺少模型')
    if (shelleyLiveSockets(base, env).length === 0) {
      result.notes.push('Shelley 未运行或 socket 不存在:先启动 Shelley(shelley serve)再接入')
      return result
    }
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const listed = shelleyCall(base, env, 'GET', '/api/custom-models')
    if (!listed.ok || !Array.isArray(listed.data)) {
      result.notes.push('Shelley 未响应或 socket 残留:先启动 Shelley(shelley serve)再接入')
      return result
    }
    const body = {
      display_name: 'IHUI',
      provider_type: 'openai',
      endpoint: baseUrl,
      api_key: apiKey,
      model_name: targetModel,
    }
    let ours = shelleyFindOurs(listed.data)
    let changed = false
    let id = ours?.model_id || ''
    if (ours) {
      const same =
        ours.provider_type === 'openai' &&
        ours.endpoint === baseUrl &&
        ours.model_name === targetModel &&
        ours.has_api_key !== false
      if (!same) {
        if (opts.dryRun) {
          result.changed = true
          result.notes.push('[dry-run] 将更新 Shelley 自定义模型 IHUI 并设为默认 profile 模型')
          return result
        }
        const updated = shelleyCall(
          base,
          env,
          'PUT',
          `/api/custom-models/${encodeURIComponent(id)}`,
          body,
        )
        if (!updated.ok) throw new Error('更新自定义模型失败')
        changed = true
      }
    } else {
      if (opts.dryRun) {
        result.changed = true
        result.notes.push('[dry-run] 将在 Shelley 新增自定义模型 IHUI 并设为默认 profile 模型')
        return result
      }
      const made = shelleyCall(base, env, 'POST', '/api/custom-models', body)
      if (!made.ok) throw new Error('新增自定义模型失败')
      id = made.data?.model_id || made.data?.id || ''
      if (!id) throw new Error('Shelley 未返回新模型 ID')
      changed = true
    }
    const profiles = shelleyCall(base, env, 'GET', '/api/profiles')
    if (!profiles.ok || !Array.isArray(profiles.data)) throw new Error('读取 Shelley profiles 失败')
    const def = profiles.data.find((p) => p && p.default === true)
    if (!def) throw new Error('Shelley 没有默认 profile')
    if (def.model !== id) {
      if (opts.dryRun) {
        result.changed = true
        result.notes.push('[dry-run] 将把 Shelley 默认 profile 的 model 指向 IHUI 模型')
        return result
      }
      const put = shelleyCall(
        base,
        env,
        'PUT',
        `/api/profiles/${encodeURIComponent(String(def.name || 'default'))}`,
        { ...def, model: id },
      )
      if (!put.ok) throw new Error('更新默认 profile 失败')
      changed = true
    }
    result.changed = changed
    if (!changed) {
      result.notes.push('Shelley:已指向网关,无需改动')
      return result
    }
    result.after = readAgentState('shelley', { home: base, env })
    result.notes.push(
      'Shelley:已通过本地 socket API 写入自定义模型 IHUI 并设为默认 profile 模型;新会话生效',
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Shelley:${msg}`)
    return result
  }
}

/** Aside(2026-12-20 增,第 109 家):~/.aside/accounts.json 的 currentAccountId(缺省/不可读按 u0),
 * 账户目录 ~/.aside/u/<id> 的 models.json(providers.ihui,Pi 结构:api/baseUrl/apiKey/models)与
 * settings.json(defaultModel={provider,modelId});保留他方 provider 与设置键。 */
function resolveAsideHome(home, env) {
  if (env.ASIDE_HOME) {
    const v = String(env.ASIDE_HOME)
    return isAbsolute(v) ? v : join(home, v)
  }
  return join(home, '.aside')
}

function asideAccountId(home, env) {
  const root = resolveAsideHome(home, env)
  const file = join(root, 'accounts.json')
  if (!existsSync(file)) return 0
  try {
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    const raw = obj && obj.currentAccountId
    const n =
      typeof raw === 'number'
        ? raw
        : Number.parseInt(
            String(raw ?? '')
              .trim()
              .replace(/^u/i, ''),
            10,
          )
    return Number.isInteger(n) && n >= 0 ? n : 0
  } catch {
    return 0
  }
}

function asidePaths(home, env) {
  const root = resolveAsideHome(home, env)
  const dir = join(root, 'u', String(asideAccountId(home, env)))
  return { root, dir, models: join(dir, 'models.json'), settings: join(dir, 'settings.json') }
}

function readAsideFields(home, env) {
  const p = asidePaths(home, env)
  if (!existsSync(p.models) && !existsSync(p.settings)) return null
  let baseUrl = null
  let model = null
  let modelFromProvider = null
  try {
    const rawModels = readIfExists(p.models).trim()
    const obj = rawModels ? JSON.parse(rawModels) : {}
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : null
    if (entry) {
      baseUrl =
        typeof entry.baseUrl === 'string'
          ? entry.baseUrl
          : typeof entry.baseURL === 'string'
            ? entry.baseURL
            : null
      const first =
        Array.isArray(entry.models) && entry.models[0] && typeof entry.models[0] === 'object'
          ? entry.models[0]
          : null
      modelFromProvider = first && typeof first.id === 'string' ? first.id : null
    }
  } catch {
    /* 损坏的 models.json 保持 null 字段,由调用方报错 */
  }
  try {
    const rawSettings = readIfExists(p.settings).trim()
    const settings = rawSettings ? JSON.parse(rawSettings) : {}
    const def = settings?.defaultModel
    if (
      def &&
      typeof def === 'object' &&
      def.provider === 'ihui' &&
      typeof def.modelId === 'string'
    )
      model = def.modelId
  } catch {
    /* 损坏的 settings.json 保持 null 字段 */
  }
  if (!model) model = modelFromProvider
  return { baseUrl, apiKey: null, model, fast: false, tiers: emptyTiers() }
}

function applyAside(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const p = asidePaths(base, env)
  const before = readAgentState('aside', { home: base, env })
  const result = {
    agent: 'aside',
    label: AGENT_LABELS.aside,
    path: p.models,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Aside 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    let targetModel = opts.model
    if (!targetModel) {
      const fields = readAsideFields(base, env)
      if (fields?.model) targetModel = fields.model
    }
    if (!targetModel) throw new Error('缺少模型')
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const rawModels = readIfExists(p.models)
    const modelsObj = rawModels.trim() ? JSON.parse(rawModels) : {}
    const prevEntry =
      modelsObj?.providers?.ihui && typeof modelsObj.providers.ihui === 'object'
        ? modelsObj.providers.ihui
        : {}
    const prevModels = Array.isArray(prevEntry.models) ? prevEntry.models : []
    const prevModelEntry =
      prevModels.find((m) => m && typeof m === 'object' && m.id === targetModel) || {}
    const entry = {
      ...prevEntry,
      api: 'openai-completions',
      baseUrl,
      apiKey,
      models: [{ ...prevModelEntry, id: targetModel, name: prevModelEntry.name || targetModel }],
    }
    const sameProvider =
      prevEntry.api === entry.api &&
      prevEntry.baseUrl === baseUrl &&
      prevEntry.apiKey === apiKey &&
      prevModels.length === 1 &&
      prevModels[0]?.id === targetModel &&
      prevModels[0]?.name === entry.models[0].name
    const nextModels = sameProvider
      ? rawModels
      : setJsonPath(rawModels, ['providers', 'ihui'], entry)
    const rawSettings = readIfExists(p.settings)
    const settingsObj = rawSettings.trim() ? JSON.parse(rawSettings) : {}
    const prevDefault =
      settingsObj?.defaultModel && typeof settingsObj.defaultModel === 'object'
        ? settingsObj.defaultModel
        : null
    const nextDefault = { ...(prevDefault || {}), provider: 'ihui', modelId: targetModel }
    const sameDefault =
      prevDefault &&
      prevDefault.provider === 'ihui' &&
      prevDefault.modelId === targetModel &&
      Object.keys(nextDefault).every((k) => prevDefault[k] === nextDefault[k])
    const nextSettings = sameDefault
      ? rawSettings
      : setJsonPath(rawSettings, ['defaultModel'], nextDefault)
    const changed = nextModels !== rawModels || nextSettings !== rawSettings
    if (!changed) {
      result.notes.push('Aside:已指向网关,无需改动')
      return result
    }
    result.changed = true
    if (opts.dryRun) {
      result.notes.push(
        `[dry-run] 将写 ${p.models} 的 providers.ihui 与 ${p.settings} 的 defaultModel`,
      )
      return result
    }
    if (existsSync(p.models)) result.backupPath = backupFile(p.models, 'aside', base)
    else if (existsSync(p.settings)) result.backupPath = backupFile(p.settings, 'aside', base)
    if (nextModels !== rawModels) atomicWrite(p.models, nextModels)
    if (nextSettings !== rawSettings) atomicWrite(p.settings, nextSettings)
    result.after = readAgentState('aside', { home: base, env })
    result.notes.push(
      'Aside:已写当前账户的 models.json(providers.ihui)与 settings.json(defaultModel);若 Aside 正在运行请重启或重开该账户',
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Aside:${msg}`)
    return result
  }
}

/** DSH Desktop(第 107 家)与 DS Bot(第 108 家):2026-12-20 增,DSH 0.1.5 起的现代布局。
 * 每个 profile 一份 profiles/<name>/cordis.patch.yml(YAML 列表:{id, config}),llm-pi-ai 行写 providers.ihui,
 * agent-default-model 行写默认 provider/model;Key 同时写 .env 与 .credentials.yaml(refs.IHUI_API_KEY)。
 * 只动这两行,保留他方 provider、其它补丁行与注释。 */
function resolveDshDesktopHome(home, env) {
  if (env.DSH_DESKTOP_HOME) {
    const v = String(env.DSH_DESKTOP_HOME)
    return isAbsolute(v) ? v : join(home, v)
  }
  if (process.platform === 'win32')
    return join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'dsh-desktop', 'harness')
  if (process.platform === 'darwin')
    return join(home, 'Library', 'Application Support', 'dsh-desktop', 'harness')
  return join(env.XDG_CONFIG_HOME || join(home, '.config'), 'dsh-desktop', 'harness')
}

function resolveDsbotHome(home, env) {
  if (env.DS_BOT_HOME) {
    const v = String(env.DS_BOT_HOME)
    return isAbsolute(v) ? v : join(home, v)
  }
  let userData = env.DS_BOT_SHELL_DATA ? String(env.DS_BOT_SHELL_DATA) : ''
  if (!userData) {
    let cfg
    if (process.platform === 'win32') cfg = env.APPDATA || join(home, 'AppData', 'Roaming')
    else if (process.platform === 'darwin') cfg = join(home, 'Library', 'Application Support')
    else cfg = env.XDG_CONFIG_HOME || join(home, '.config')
    userData = join(cfg, 'DS Bot')
    const legacy = join(cfg, 'DeepSeek Bot')
    if (!existsSync(join(userData, 'locations.json')) && existsSync(legacy)) userData = legacy
  }
  const loc = join(userData, 'locations.json')
  if (!existsSync(loc)) return join(home, '.ds-bot')
  try {
    const obj = JSON.parse(readFileSync(loc, 'utf8'))
    if (obj && typeof obj.dataDir === 'string' && obj.dataDir.trim()) return obj.dataDir.trim()
  } catch {
    /* locations.json 不可读按未知处理,回落到默认数据目录 */
  }
  return join(home, '.ds-bot')
}

function dshYamlScalar(raw) {
  const t = String(raw ?? '').trim()
  if (!t) return null
  if (t[0] === '"') {
    try {
      const m = /^"(?:\\.|[^"\\])*"/.exec(t)
      if (m) return JSON.parse(m[0])
    } catch {
      /* 引号损坏时按裸值读 */
    }
  }
  if (t[0] === "'") {
    const end = t.indexOf("'", 1)
    if (end > 0) return t.slice(1, end).replace(/''/g, "'")
  }
  const hash = t.search(/\s#/)
  return (hash >= 0 ? t.slice(0, hash) : t).trim() || null
}

function dshIndentOf(line) {
  return line.length - line.replace(/^\s+/, '').length
}

function dshPatchSplit(text) {
  const raw = text == null ? '' : String(text)
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const lines = raw === '' ? [] : raw.replace(/\r\n/g, '\n').split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const head = []
  const items = []
  let cur = null
  for (const line of lines) {
    if (/^-\s/.test(line)) {
      if (cur) items.push(cur)
      cur = { id: '', lines: [line] }
    } else if (cur) {
      cur.lines.push(line)
    } else {
      head.push(line)
    }
  }
  if (cur) items.push(cur)
  for (const it of items) {
    const m = /^-\s+id:\s*(.*)$/.exec(it.lines[0] || '')
    it.id = m ? dshYamlScalar(m[1]) : ''
  }
  return { eol, head, items }
}

function dshPatchJoin(parts) {
  const lines = parts.head.slice()
  for (const it of parts.items) {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== '') lines.push('')
    lines.push(...it.lines)
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines.join(parts.eol) + parts.eol
}

function dshPatchBlockEnd(lines, start) {
  const indent = dshIndentOf(lines[start])
  let end = lines.length
  for (let i = start + 1; i < lines.length; i += 1) {
    const t = lines[i].trim()
    if (!t || t.startsWith('#')) continue
    if (dshIndentOf(lines[i]) <= indent) {
      end = i
      break
    }
  }
  return end
}

function dshRouteLines(model, baseUrl, keyIndent) {
  const p = ' '.repeat(keyIndent)
  const p2 = ' '.repeat(keyIndent + 2)
  const p4 = ' '.repeat(keyIndent + 4)
  const p6 = ' '.repeat(keyIndent + 6)
  return [
    `${p}ihui:`,
    `${p2}displayName: IHUI`,
    `${p2}apiKeyEnv: IHUI_API_KEY`,
    `${p2}api: openai-completions`,
    `${p2}baseURL: ${JSON.stringify(baseUrl)}`,
    `${p2}models:`,
    `${p4}- id: ${JSON.stringify(model)}`,
    `${p6}name: ${JSON.stringify(model)}`,
  ]
}

function dshNewPiItemLines(model, baseUrl) {
  return [
    '- id: llm-pi-ai',
    '  name: "@deepseek-ai/dsh-llm-pi-ai"',
    '  config:',
    '    providers:',
    ...dshRouteLines(model, baseUrl, 6),
  ]
}

function dshMergePiItem(lines, model, baseUrl) {
  const out = lines.slice()
  let cfgIdx = out.findIndex((l) => /^(\s*)config:\s*(?:#.*)?$/.test(l))
  if (cfgIdx < 0) {
    out.push('  config:', '    providers:', ...dshRouteLines(model, baseUrl, 6))
    return out
  }
  if (/^(\s*)config:\s*\{\s*\}\s*$/.test(out[cfgIdx])) out[cfgIdx] = '  config:'
  const cfgIndent = dshIndentOf(out[cfgIdx])
  const cfgEnd = dshPatchBlockEnd(out, cfgIdx)
  let provIdx = -1
  for (let i = cfgIdx + 1; i < cfgEnd; i += 1) {
    if (/^\s*providers:\s*(?:#.*)?$/.test(out[i]) || /^\s*providers:\s*\{\s*\}\s*$/.test(out[i])) {
      provIdx = i
      break
    }
  }
  if (provIdx < 0) {
    let pos = cfgEnd
    while (pos > cfgIdx + 1 && out[pos - 1].trim() === '') pos -= 1
    out.splice(pos, 0, '    providers:', ...dshRouteLines(model, baseUrl, 6))
    return out
  }
  if (/^\s*providers:\s*\{\s*\}\s*$/.test(out[provIdx])) out[provIdx] = '    providers:'
  const provIndent = dshIndentOf(out[provIdx])
  const provEnd = dshPatchBlockEnd(out, provIdx)
  let childIndent = -1
  for (let i = provIdx + 1; i < provEnd; i += 1) {
    const t = out[i].trim()
    if (!t || t.startsWith('#')) continue
    if (dshIndentOf(out[i]) > provIndent) {
      childIndent = dshIndentOf(out[i])
      break
    }
  }
  if (childIndent < 0) childIndent = provIndent + 2
  let iIdx = -1
  for (let i = provIdx + 1; i < provEnd; i += 1) {
    if (dshIndentOf(out[i]) === childIndent && /^\s*ihui:\s*(?:#.*)?$/.test(out[i])) {
      iIdx = i
      break
    }
  }
  const route = dshRouteLines(model, baseUrl, childIndent)
  if (iIdx >= 0) {
    let iEnd = iIdx + 1
    while (iEnd < provEnd) {
      const t = out[iEnd].trim()
      if (t && !t.startsWith('#') && dshIndentOf(out[iEnd]) <= childIndent) break
      iEnd += 1
    }
    while (iEnd > iIdx + 1 && out[iEnd - 1].trim() === '') iEnd -= 1
    out.splice(iIdx, iEnd - iIdx, ...route)
  } else {
    let pos = provEnd
    while (pos > provIdx + 1 && out[pos - 1].trim() === '') pos -= 1
    out.splice(pos, 0, ...route)
  }
  return out
}

function dshDefaultItemLines(model, previousLines = []) {
  const efforts = previousLines.filter((l) => /^\s+effort:\s*/.test(l))
  return [
    '- id: agent-default-model',
    '  config:',
    '    provider: ihui',
    `    model: ${JSON.stringify(model)}`,
    ...efforts,
  ]
}

function dshParsePatch(raw) {
  const parsed = { baseUrl: null, model: null }
  const parts = dshPatchSplit(raw)
  const pi = parts.items.find((i) => i.id === 'llm-pi-ai')
  if (pi) {
    const lines = pi.lines
    let pIdx = -1
    for (let i = 0; i < lines.length; i += 1) {
      if (/^\s*providers:\s*$/.test(lines[i])) {
        pIdx = i
        break
      }
    }
    if (pIdx >= 0) {
      const pIndent = dshIndentOf(lines[pIdx])
      const pEnd = dshPatchBlockEnd(lines, pIdx)
      let childIndent = -1
      for (let i = pIdx + 1; i < pEnd; i += 1) {
        const t = lines[i].trim()
        if (t && !t.startsWith('#') && dshIndentOf(lines[i]) > pIndent) {
          childIndent = dshIndentOf(lines[i])
          break
        }
      }
      if (childIndent > 0) {
        let iIdx = -1
        for (let i = pIdx + 1; i < pEnd; i += 1) {
          if (dshIndentOf(lines[i]) === childIndent && /^\s*ihui:\s*$/.test(lines[i])) {
            iIdx = i
            break
          }
        }
        if (iIdx >= 0) {
          const iEnd = dshPatchBlockEnd(lines, iIdx)
          for (let i = iIdx + 1; i < iEnd; i += 1) {
            const mBase = /^\s*baseURL:\s*(.*)$/.exec(lines[i])
            if (mBase) parsed.baseUrl = dshYamlScalar(mBase[1])
            const mId = /^\s*-\s+id:\s*(.+)$/.exec(lines[i])
            if (mId && !parsed.model) parsed.model = dshYamlScalar(mId[1])
          }
        }
      }
    }
  }
  const def = parts.items.find((i) => i.id === 'agent-default-model')
  if (def) {
    let provider = null
    let model = null
    for (const line of def.lines) {
      const mp = /^\s+provider:\s*(.*)$/.exec(line)
      if (mp) provider = dshYamlScalar(mp[1])
      const mm = /^\s+model:\s*(.*)$/.exec(line)
      if (mm) model = dshYamlScalar(mm[1])
    }
    if (provider === 'ihui') parsed.model = model || parsed.model
  }
  return parsed
}

function dshModernPaths(home, env, agentId) {
  const dir =
    agentId === 'dsh-desktop' ? resolveDshDesktopHome(home, env) : resolveDsbotHome(home, env)
  const profile = agentId === 'dsh-desktop' ? 'desktop' : 'ds-bot'
  return {
    dir,
    patch: join(dir, 'profiles', profile, 'cordis.patch.yml'),
    envFile: join(dir, '.env'),
    creds: join(dir, '.credentials.yaml'),
  }
}

function readDshModernFields(home, env, agentId) {
  const p = dshModernPaths(home, env, agentId)
  if (!existsSync(p.patch)) return null
  const parsed = dshParsePatch(readFileSync(p.patch, 'utf8'))
  return {
    baseUrl: parsed.baseUrl,
    apiKey: null,
    model: parsed.model,
    fast: false,
    tiers: emptyTiers(),
  }
}

function setDshCredentialRef(raw, key, value) {
  const rawText = raw == null ? '' : String(raw)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.replace(/\r\n/g, '\n').split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const formatted = JSON.stringify(String(value))
  let refsIdx = lines.findIndex((l) => /^refs\s*:\s*(?:#.*)?$/.test(l))
  const keyRe = new RegExp(`^(\\s+)${key}\\s*:`)
  if (refsIdx >= 0) {
    let end = lines.length
    for (let i = refsIdx + 1; i < lines.length; i += 1) {
      const t = lines[i].trim()
      if (!t || t.startsWith('#')) continue
      if (dshIndentOf(lines[i]) === 0) {
        end = i
        break
      }
    }
    let keyIdx = -1
    for (let i = refsIdx + 1; i < end; i += 1) if (keyRe.test(lines[i])) keyIdx = i
    if (keyIdx >= 0) {
      lines[keyIdx] = `  ${key}: ${formatted}`
    } else {
      let childIndent = 2
      for (let i = refsIdx + 1; i < end; i += 1) {
        const t = lines[i].trim()
        if (t && !t.startsWith('#')) {
          childIndent = dshIndentOf(lines[i])
          break
        }
      }
      let pos = end
      while (pos > refsIdx + 1 && lines[pos - 1].trim() === '') pos -= 1
      lines.splice(pos, 0, `${' '.repeat(childIndent)}${key}: ${formatted}`)
    }
  } else {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== '') lines.push('')
    lines.push('refs:', `  ${key}: ${formatted}`)
  }
  return `${lines.join(eol)}${eol}`
}

function applyDshModern(opts, agentId) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const paths = dshModernPaths(base, env, agentId)
  const before = readAgentState(agentId, { home: base, env })
  const result = {
    agent: agentId,
    label: AGENT_LABELS[agentId],
    path: paths.patch,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      `${AGENT_LABELS[agentId]} 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)`,
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    let targetModel = opts.model
    if (!targetModel) {
      const fields = readDshModernFields(base, env, agentId)
      if (fields?.model) targetModel = fields.model
    }
    if (!targetModel) throw new Error('缺少模型')
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const rawPatch = readIfExists(paths.patch)
    const rawEnv = readIfExists(paths.envFile)
    const rawCreds = readIfExists(paths.creds)
    const parts = dshPatchSplit(rawPatch)
    const pi = parts.items.find((i) => i.id === 'llm-pi-ai')
    if (pi) pi.lines = dshMergePiItem(pi.lines, targetModel, baseUrl)
    else parts.items.push({ id: 'llm-pi-ai', lines: dshNewPiItemLines(targetModel, baseUrl) })
    const def = parts.items.find((i) => i.id === 'agent-default-model')
    if (def) def.lines = dshDefaultItemLines(targetModel, def.lines)
    else parts.items.push({ id: 'agent-default-model', lines: dshDefaultItemLines(targetModel) })
    const nextPatch = dshPatchJoin(parts)
    const nextEnv = setEnvValue(rawEnv, 'IHUI_API_KEY', apiKey)
    const nextCreds = setDshCredentialRef(rawCreds, 'IHUI_API_KEY', apiKey)
    const changed = nextPatch !== rawPatch || nextEnv !== rawEnv || nextCreds !== rawCreds
    if (!changed) {
      result.notes.push(`${AGENT_LABELS[agentId]}:已指向网关,无需改动`)
      return result
    }
    result.changed = true
    if (opts.dryRun) {
      result.notes.push(
        `[dry-run] 将写 ${paths.patch} 的 llm-pi-ai/agent-default-model 与 .env/.credentials.yaml`,
      )
      return result
    }
    if (existsSync(paths.patch)) result.backupPath = backupFile(paths.patch, agentId, base)
    if (nextPatch !== rawPatch) atomicWrite(paths.patch, nextPatch)
    if (nextEnv !== rawEnv) atomicWrite(paths.envFile, nextEnv)
    if (nextCreds !== rawCreds) atomicWrite(paths.creds, nextCreds)
    result.after = readAgentState(agentId, { home: base, env })
    result.notes.push(
      `${AGENT_LABELS[agentId]}:已写 profiles 补丁的 llm-pi-ai 网关路由与 agent-default-model,Key 同时写入 .env 与 .credentials.yaml;重启应用生效`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`${AGENT_LABELS[agentId]}:${msg}`)
    return result
  }
}

/** Avibe(2026-12-20 增,第 106 家):home=$AVIBE_HOME 或 ~/.avibe(~/.vibe_remote 旧目录),配置在 config/config.json 的 model_hub.sources;运行时经 runtime/control-ipc/endpoint.json 的本地端口+bearer 调 /internal/model-hub。 */
function resolveAvibeHome(home, env) {
  if (env.AVIBE_HOME) {
    const v = String(env.AVIBE_HOME)
    if (v.startsWith('~')) return join(home, v.slice(1))
    return isAbsolute(v) ? v : join(home, v)
  }
  const modern = join(home, '.avibe')
  if (!existsSync(modern) && existsSync(join(home, '.vibe_remote')))
    return join(home, '.vibe_remote')
  return modern
}

function avibeSources(dataDir) {
  const file = join(dataDir, 'config', 'config.json')
  if (!existsSync(file)) return []
  try {
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    const list =
      obj && obj.model_hub && Array.isArray(obj.model_hub.sources) ? obj.model_hub.sources : []
    return list.filter((s) => s && typeof s === 'object')
  } catch {
    return []
  }
}

function avibeFindOurs(sources, gatewayBaseUrl) {
  const want = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : ''
  return (
    sources.find((s) => s.id === 'ihui' || s.display_name === 'IHUI') ||
    (want
      ? sources.find(
          (s) => s.vendor === 'custom' && String(s.base_url || '').replace(/\/+$/, '') === want,
        )
      : null) ||
    null
  )
}

function avibeEndpoint(dataDir) {
  const file = join(dataDir, 'runtime', 'control-ipc', 'endpoint.json')
  if (!existsSync(file)) return null
  try {
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    const port = Number(obj.port)
    if (!Number.isInteger(port) || port <= 0 || port > 65535) return null
    return {
      base: `http://127.0.0.1:${port}`,
      token: typeof obj.bearer_token === 'string' ? obj.bearer_token : '',
    }
  } catch {
    return null
  }
}

function readAvibeFields(home, env) {
  const dir = resolveAvibeHome(home, env)
  const src = avibeFindOurs(avibeSources(dir), gatewayBaseUrlFromEnv(env))
  if (!src) return null
  return {
    baseUrl: src.base_url || null,
    apiKey: null,
    model: null,
    fast: false,
    tiers: emptyTiers(),
  }
}

function gatewayBaseUrlFromEnv() {
  return null
}

function applyAvibe(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const dir = resolveAvibeHome(base, env)
  const path = join(dir, 'config', 'config.json')
  const before = readAgentState('avibe', { home: base, env })
  const result = {
    agent: 'avibe',
    label: AGENT_LABELS.avibe,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Avibe 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const src = avibeFindOurs(avibeSources(dir), gatewayBaseUrl)
    if (src && String(src.base_url || '').replace(/\/+$/, '') === baseUrl) {
      // 已接线:对标 Magpie Sync,若 Avibe 在运行则请求它重新拉取网关模型列表
      // (模型增删要过最多半小时才会被 Avibe 自己刷新);这是维护动作,不改配置,幂等仍报 changed=false。
      const ep = avibeEndpoint(dir)
      if (ep && src.id) {
        const h = ep.token ? { Authorization: `Bearer ${ep.token}` } : {}
        const refreshed = httpJsonSync('POST', `${ep.base}/internal/model-hub`, {
          headers: h,
          body: { operation: 'refresh_source', payload: { source_id: src.id } },
        })
        if (refreshed.ok) {
          result.notes.push('Avibe:IHUI source 已指向网关,已请求 Avibe 刷新模型列表,无需改动')
          return result
        }
        result.notes.push(
          `Avibe:IHUI source 已指向网关,无需改动(刷新模型列表失败: ${refreshed.error || 'Avibe 未响应'})`,
        )
        return result
      }
      result.notes.push('Avibe:IHUI source 已指向网关,无需改动')
      return result
    }
    const endpoint = avibeEndpoint(dir)
    if (!endpoint) {
      result.notes.push(
        'Avibe 未运行或 runtime/control-ipc/endpoint.json 不可用:先启动 Avibe(vibe start)再接入',
      )
      return result
    }
    if (opts.dryRun) {
      result.changed = true
      result.notes.push('[dry-run] 将通过 Avibe 本地 IPC 新增 source')
      return result
    }
    const headers = endpoint.token ? { Authorization: `Bearer ${endpoint.token}` } : {}
    if (src) {
      const del = httpJsonSync('POST', `${endpoint.base}/internal/model-hub`, {
        headers,
        body: { operation: 'delete_source', payload: { source_id: src.id, force: true } },
      })
      if (!del.ok) throw new Error(`删除旧 source 失败: ${del.error || ''}`)
    }
    const made = httpJsonSync('POST', `${endpoint.base}/internal/model-hub`, {
      headers,
      body: {
        operation: 'create_source',
        payload: {
          source: {
            kind: 'api_key',
            vendor: 'custom',
            display_name: 'IHUI',
            base_url: baseUrl,
            key: apiKey,
            protocol: 'openai_chat',
            supply_channel: 'hub',
            billing: 'metered',
            save_unverified: true,
          },
        },
      },
    })
    if (!made.ok) throw new Error(`新增 source 失败: ${made.error || ''}`)
    result.changed = true
    result.after = opts.dryRun ? before : readAgentState('avibe', { home: base, env })
    result.notes.push(
      `Avibe:已通过本地 IPC 新增 source(vendor=custom, base_url=${baseUrl});Avibe 会自动列出网关模型`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Avibe:${msg}`)
    return result
  }
}

/** Kun(2026-12-20 增,第 105 家):数据目录 $KUN_DATA_DIR 或 ~/.kun/data;运行时经 runtime.json 的 baseUrl+runtimeToken 调 admin API,不运行时只读 model-connections.v2.json。 */
function resolveKunDataDir(home, env) {
  if (env.KUN_DATA_DIR)
    return isAbsolute(String(env.KUN_DATA_DIR))
      ? String(env.KUN_DATA_DIR)
      : join(home, String(env.KUN_DATA_DIR))
  return join(home, '.kun', 'data')
}

function kunRuntime(dataDir) {
  const file = join(dataDir, 'runtime.json')
  if (!existsSync(file)) return null
  try {
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    if (!obj || typeof obj.baseUrl !== 'string') return null
    const base = obj.baseUrl.replace(/\/+$/, '')
    if (!/^https?:\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:\d+)?$/i.test(base)) return null
    return { base, token: typeof obj.runtimeToken === 'string' ? obj.runtimeToken : '' }
  } catch {
    return null
  }
}

function kunRegistryState(dataDir) {
  const file = join(dataDir, 'model-connections.v2.json')
  if (!existsSync(file)) return null
  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'))
    const profiles = doc && doc.profiles && typeof doc.profiles === 'object' ? doc.profiles : {}
    const providers = Object.entries(profiles).map(([id, p]) => ({
      ...(p && typeof p === 'object' ? p : {}),
      id: p.id || id,
    }))
    return {
      revision: Number(doc.revision) || 0,
      providers,
      defaultProviderId: doc.defaultProviderId || '',
      defaultModel: doc.defaultModel || '',
    }
  } catch {
    return null
  }
}

function kunFindOurs(state, gatewayBaseUrl) {
  const want = gatewayBaseUrl ? `${stripTrailingSlash(gatewayBaseUrl)}/v1` : ''
  const providers = Array.isArray(state.providers) ? state.providers : []
  return (
    providers.find(
      (p) =>
        p &&
        (p.id === 'ihui' ||
          p.id === 'magpie' ||
          (want && (p.baseUrl === want || p.baseURL === want))),
    ) || null
  )
}

function readKunFields(home, env) {
  const dir = resolveKunDataDir(home, env)
  const state = kunRegistryState(dir)
  if (!state) return null
  const p = kunFindOurs(state, null)
  if (!p) return null
  return {
    baseUrl: p.baseUrl || p.baseURL || null,
    apiKey: null,
    model: p.selectedModel || (Array.isArray(p.models) && p.models[0]) || null,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyKun(opts) {
  const { home, env, gatewayBaseUrl, apiKey, model, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const dir = resolveKunDataDir(base, env)
  const path = resolveConfigPath('kun', { home: base, env })
  const before = readAgentState('kun', { home: base, env })
  const result = {
    agent: 'kun',
    label: AGENT_LABELS.kun,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Kun 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    if (!model) throw new Error('缺少模型:Kun 需要指定模型')
    const rt = kunRuntime(dir)
    if (!rt) {
      result.notes.push(
        'Kun 未运行或 runtime.json 不指向本机回环地址:先打开 Kun 再接入(连接只能由运行时 admin API 写入)',
      )
      return result
    }
    const authHeaders = rt.token ? { Authorization: `Bearer ${rt.token}` } : {}
    const snapRes = httpJsonSync('GET', `${rt.base}/v1/model-connections`, {
      headers: authHeaders,
      timeoutSec: 1,
    })
    if (!snapRes.ok || !snapRes.data) {
      result.notes.push('Kun 运行时无响应:先打开 Kun 再接入')
      return result
    }
    const snap = snapRes.data
    const p = kunFindOurs(snap, gatewayBaseUrl)
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const already =
      p &&
      (p.baseUrl || p.baseURL) === baseUrl &&
      p.selectedModel === model &&
      Array.isArray(p.models) &&
      p.models.includes(model) &&
      snap.defaultProviderId === p.id &&
      snap.defaultModel === model
    if (already) {
      result.notes.push('Kun:IHUI 连接已指向网关并选为默认模型,无需改动')
      return result
    }
    if (opts.dryRun) {
      result.changed = true
      result.notes.push('[dry-run] 将通过 Kun 运行时 admin API 写入连接')
      return result
    }
    let state = snap
    let id = p && p.id
    if (!p) {
      const conn = httpJsonSync('POST', `${rt.base}/v1/model-connections/connect`, {
        headers: authHeaders,
        body: {
          expectedRevision: snap.revision,
          id: 'ihui',
          name: 'IHUI',
          kind: 'http',
          authType: 'api-key',
          baseUrl,
          endpointFormat: 'chat_completions',
          credential: apiKey,
          models: [model],
          selectedModel: model,
          modelCapabilities: {},
          probe: false,
          select: true,
        },
      })
      if (!conn.ok) throw new Error(`新增连接失败: ${conn.error || ''}`)
      state = conn.data || snap
      id = 'ihui'
      result.changed = true
    } else {
      if (
        (p.baseUrl || p.baseURL) !== baseUrl ||
        !Array.isArray(p.models) ||
        !p.models.includes(model)
      ) {
        const patched = httpJsonSync(
          'PATCH',
          `${rt.base}/v1/model-connections/${encodeURIComponent(p.id)}`,
          {
            headers: authHeaders,
            body: { expectedRevision: state.revision, models: [model], modelCapabilities: {} },
          },
        )
        if (!patched.ok) throw new Error(`更新连接失败: ${patched.error || ''}`)
        state = patched.data || state
        result.changed = true
      }
      if (
        state.defaultProviderId !== p.id ||
        p.selectedModel !== model ||
        state.defaultModel !== model
      ) {
        const sel = httpJsonSync('POST', `${rt.base}/v1/model-connections/select`, {
          headers: authHeaders,
          body: { expectedRevision: state.revision, providerId: id, model },
        })
        if (!sel.ok) throw new Error(`选择模型失败: ${sel.error || ''}`)
        state = sel.data || state
        result.changed = true
      }
    }
    result.after = opts.dryRun ? before : readAgentState('kun', { home: base, env })
    result.notes.push(
      `Kun:已通过运行时 admin API 写入连接(id=${id}, baseUrl=${baseUrl}, model=${model})并设为默认;新会话生效`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Kun:${msg}`)
    return result
  }
}

/** Nowledge Mem(2026-12-20 增,第 104 家):本地 HTTP API(http://127.0.0.1:14242,env NMEM_API_URL 可覆盖),经 /remote-llm/config 写 provider=ihui。 */
function memApiBase(env) {
  return String(env.NMEM_API_URL || 'http://127.0.0.1:14242').replace(/\/+$/, '')
}

function memProviderFromConfig(data) {
  if (!data || typeof data !== 'object') return null
  const providers = data.providers
  if (Array.isArray(providers))
    return providers.find((p) => p && (p.id === 'ihui' || p.provider === 'ihui')) || null
  if (providers && typeof providers === 'object') return providers.ihui || null
  return null
}

function readNowledgeMemFields(home, env) {
  const api = memApiBase(env)
  const res = httpJsonSync('GET', `${api}/remote-llm/config`, { timeoutSec: 0.4 })
  if (!res.ok || !res.data) return null
  const p = memProviderFromConfig(res.data)
  if (!p) return null
  return {
    baseUrl: p.api_base || p.apiBase || null,
    apiKey: null,
    model: p.model || null,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyNowledgeMem(opts) {
  const { home, env, gatewayBaseUrl, apiKey, model, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('nowledgemem', { home: base, env })
  const before = readAgentState('nowledgemem', { home: base, env })
  const result = {
    agent: 'nowledgemem',
    label: AGENT_LABELS.nowledgemem,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Nowledge Mem 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    if (!model) throw new Error('缺少模型:Nowledge Mem 需要指定模型')
    const api = memApiBase(env)
    const curRes = httpJsonSync('GET', `${api}/remote-llm/config`, { timeoutSec: 1 })
    if (!curRes.ok || !curRes.data) {
      result.notes.push(`Nowledge Mem 未运行或本地 API 无响应(${api}):先打开 Nowledge Mem 再接入`)
      return result
    }
    const cur = curRes.data
    const p = memProviderFromConfig(cur)
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    const already =
      cur.enabled === true &&
      cur.active_provider === 'ihui' &&
      p &&
      p.model === model &&
      (p.api_base || p.apiBase) === baseUrl &&
      p.has_api_key === true
    if (!already) {
      if (opts.dryRun) {
        result.changed = true
        result.notes.push('[dry-run] 将写 Nowledge Mem provider=ihui')
        return result
      }
      const post = httpJsonSync('POST', `${api}/remote-llm/config`, {
        body: {
          enabled: true,
          provider: 'ihui',
          provider_type: 'openai',
          model,
          api_base: baseUrl,
          api_key: apiKey,
          temperature: 0.7,
          max_tokens: 8192,
          timeout: 60,
        },
      })
      if (!post.ok) throw new Error(`写入 provider 失败: ${post.error || ''}`)
      if (cur.enabled !== true) {
        const on = httpJsonSync('POST', `${api}/remote-llm/enabled`, { body: { enabled: true } })
        if (!on.ok) throw new Error(`开启 AI 失败: ${on.error || ''}`)
      }
      result.changed = true
    }
    if (!result.changed) {
      result.notes.push('Nowledge Mem:provider ihui 已指向 IHUI 网关,无需改动')
      return result
    }
    result.after = opts.dryRun ? before : readAgentState('nowledgemem', { home: base, env })
    result.notes.push(
      `Nowledge Mem:已通过本地 API 写入 provider=ihui(model=${model}, api_base=${baseUrl})并设为激活/开启 AI`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Nowledge Mem:${msg}`)
    return result
  }
}

/** Alma(2026-12-20 增,第 103 家):本地 REST API(http://localhost:23001,env ALMA_API_URL 可覆盖),provider id=ihui。 */
const ALMA_PROVIDER_ID = 'ihui'

function almaApiBase(env) {
  return String(env.ALMA_API_URL || 'http://localhost:23001').replace(/\/+$/, '')
}

function httpJsonSync(method, url, { body, timeoutSec = 1, headers = {}, socket = '' } = {}) {
  let curl = process.platform === 'win32' ? 'curl.exe' : 'curl'
  if (process.platform === 'win32') {
    const abs = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'curl.exe')
    if (existsSync(abs)) curl = abs
  }
  const short = Math.min(Number(timeoutSec) || 1, 1)
  const args = []
  if (socket) args.push('--unix-socket', socket)
  args.push(
    '-sS',
    '--connect-timeout',
    '0.25',
    '--max-time',
    String(short),
    '-X',
    method,
    '-H',
    'Accept: application/json',
  )
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
  if (body !== undefined) {
    args.push('-H', 'Content-Type: application/json', '--data-binary', JSON.stringify(body))
  }
  args.push(url)
  const res = spawnSync(curl, args, { encoding: 'utf8', windowsHide: true })
  if (res.error) return { ok: false, status: 0, error: res.error.message }
  if (res.status !== 0)
    return { ok: false, status: 0, error: (res.stderr || '').trim() || `curl exit ${res.status}` }
  let data = null
  const text = (res.stdout || '').trim()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  return { ok: true, status: 200, data, text }
}

function almaProviderList(data) {
  if (Array.isArray(data)) return data
  if (data && Array.isArray(data.providers)) return data.providers
  return []
}

function almaFindProvider(providers) {
  return providers.find((p) => p && (p.id === ALMA_PROVIDER_ID || p.name === 'IHUI')) || null
}

function almaSettingsOf(api, timeoutSec = 0.4) {
  const res = httpJsonSync('GET', `${api}/api/settings`, { timeoutSec })
  if (!res.ok || !res.data || typeof res.data !== 'object' || Array.isArray(res.data)) return null
  return res.data
}

function readAlmaFields(home, env) {
  const api = almaApiBase(env)
  const res = httpJsonSync('GET', `${api}/api/providers`, { timeoutSec: 0.4 })
  if (!res.ok) return null
  const p = almaFindProvider(almaProviderList(res.data))
  if (!p) return null
  let model = Array.isArray(p.models) && p.models.length ? p.models[0] : null
  // Alma 的当前默认模型在 /api/settings 的 chat.defaultModel,形如 "<providerId>:<model>"。
  const settings = almaSettingsOf(api)
  const def =
    settings && settings.chat && typeof settings.chat === 'object'
      ? settings.chat.defaultModel
      : null
  if (typeof def === 'string' && p.id && def.startsWith(`${p.id}:`))
    model = def.slice(String(p.id).length + 1) || model
  return {
    baseUrl: p.baseURL || null,
    apiKey: typeof p.apiKey === 'string' ? p.apiKey : null,
    model,
    fast: false,
    tiers: emptyTiers(),
  }
}

function applyAlma(opts) {
  const { home, env, gatewayBaseUrl, apiKey, model, fast, tiers } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('alma', { home: base, env })
  const before = readAgentState('alma', { home: base, env })
  const result = {
    agent: 'alma',
    label: AGENT_LABELS.alma,
    path,
    changed: false,
    dryRun: opts.dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Alma 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    const api = almaApiBase(env)
    const listRes = httpJsonSync('GET', `${api}/api/providers`)
    if (!listRes.ok) {
      result.notes.push(`Alma 未运行或本地 API 无响应(${api}):先启动 Alma 再接入`)
      return result
    }
    const providers = almaProviderList(listRes.data)
    const existing = almaFindProvider(providers)
    const baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    let id = existing && existing.id
    if (!id) {
      id = ALMA_PROVIDER_ID
      result.changed = true
      if (!opts.dryRun) {
        const body = {
          id: ALMA_PROVIDER_ID,
          name: 'IHUI',
          type: 'openai',
          apiKey,
          baseURL: baseUrl,
          enabled: true,
        }
        const made = httpJsonSync('POST', `${api}/api/providers`, { body })
        if (!made.ok) throw new Error(`新增 provider 失败: ${made.error || ''}`)
        const madeObj = made.data && typeof made.data === 'object' ? made.data : {}
        id = madeObj.id || (madeObj.provider && madeObj.provider.id) || ALMA_PROVIDER_ID
      }
    } else if (
      existing.baseURL !== baseUrl ||
      existing.enabled !== true ||
      (apiKey && existing.apiKey !== apiKey)
    ) {
      result.changed = true
      if (!opts.dryRun) {
        const put = httpJsonSync('PUT', `${api}/api/providers/${encodeURIComponent(id)}`, {
          body: { baseURL: baseUrl, apiKey, enabled: true },
        })
        if (!put.ok) throw new Error(`更新 provider 失败: ${put.error || ''}`)
      }
    }
    if (model) {
      const currentModels = existing && Array.isArray(existing.models) ? existing.models : []
      if (!currentModels.includes(model)) {
        result.changed = true
        if (!opts.dryRun) {
          const putModels = httpJsonSync(
            'PUT',
            `${api}/api/providers/${encodeURIComponent(id)}/models`,
            {
              body: { models: [model], availableModels: [{ id: model, name: model }] },
            },
          )
          if (!putModels.ok) throw new Error(`更新模型列表失败: ${putModels.error || ''}`)
        }
      }
      // 对标 Magpie:选中的模型同时设为 Alma 默认模型(chat.defaultModel="<providerId>:<model>"),
      // PUT 回整份 settings,其余键原样保留。
      const settings = almaSettingsOf(api, 1.5)
      const curDefault =
        settings &&
        settings.chat &&
        typeof settings.chat === 'object' &&
        typeof settings.chat.defaultModel === 'string'
          ? settings.chat.defaultModel
          : null
      const targetDefault = `${id}:${model}`
      if (settings && curDefault !== targetDefault) {
        result.changed = true
        if (!opts.dryRun) {
          if (!settings.chat || typeof settings.chat !== 'object' || Array.isArray(settings.chat))
            settings.chat = {}
          settings.chat.defaultModel = targetDefault
          const putSettings = httpJsonSync('PUT', `${api}/api/settings`, {
            body: settings,
            timeoutSec: 1,
          })
          if (!putSettings.ok) throw new Error(`更新默认模型失败: ${putSettings.error || ''}`)
        }
      }
    }
    if (!result.changed) {
      result.notes.push('Alma:provider ihui 已指向 IHUI 网关,无需改动')
      return result
    }
    if (opts.dryRun) {
      result.notes.push(
        `[dry-run] 将通过 Alma 本地 API 写入 provider(id=${id}, baseURL=${baseUrl}${model ? `, 默认模型=${model}` : ''})`,
      )
      return result
    }
    result.after = readAgentState('alma', { home: base, env })
    result.notes.push(
      `Alma:已通过本地 API 写入 provider(id=${id}, baseURL=${baseUrl}${model ? `, 默认模型=${model}` : ''});无需重启,模型选择器可见`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Alma:${msg}`)
    return result
  }
}

/** Claude Desktop(2026-12-20 增,第 102 家):3p 部署模式——Claude/claude_desktop_config.json、Claude-3p/claude_desktop_config.json、Claude-3p/configLibrary/<id>.json 与 _meta.json。 */
const CLAUDE_DESKTOP_PROFILE_ID = '00000000-0000-4000-8000-000069687569'

/** 在 local 根下发现 MSIX 打包版 Claude Desktop 的 LocalCache 目录(Claude_<publisher> 或 AnthropicPBC.Claude_<publisher>)。 */
function claudeDesktopPackageCache(local) {
  const base = join(local, 'Packages')
  if (!existsSync(base)) return ''
  let names = []
  try {
    names = readdirSync(base, { withFileTypes: true })
      .filter(
        (e) =>
          e.isDirectory() &&
          (e.name.startsWith('Claude_') || e.name.startsWith('AnthropicPBC.Claude_')),
      )
      .map((e) => e.name)
      .sort()
  } catch {
    return ''
  }
  const dirs = []
  for (const n of names) {
    const cache = join(base, n, 'LocalCache')
    if (existsSync(cache)) dirs.push(cache)
  }
  if (!dirs.length) return ''
  const ran = dirs.find(
    (d) =>
      existsSync(join(d, 'Roaming', 'Claude', 'Local State')) ||
      existsSync(join(d, 'Local', 'Claude-3p', 'Local State')),
  )
  return ran || dirs[0]
}

function claudeDesktopSetOf(root) {
  const dir = join(root, 'Claude')
  const dir3p = join(root, 'Claude-3p')
  return {
    dir,
    dir3p,
    config: join(dir, 'claude_desktop_config.json'),
    config3p: join(dir3p, 'claude_desktop_config.json'),
    library: join(dir3p, 'configLibrary'),
    meta: join(dir3p, 'configLibrary', '_meta.json'),
    prof: join(dir3p, 'configLibrary', `${CLAUDE_DESKTOP_PROFILE_ID}.json`),
  }
}

/** Claude Desktop 的全部配置目录组:macOS/Linux 单组;Windows 同时覆盖经典目录与 MSIX 打包版(若存在)。 */
function claudeDesktopSets(home, env) {
  if (env.CLAUDE_DESKTOP_CONFIG_DIR) return [claudeDesktopSetOf(env.CLAUDE_DESKTOP_CONFIG_DIR)]
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || home !== realHome
  const localRoot = isolated
    ? join(home, 'AppData', 'Local')
    : env.LOCALAPPDATA || join(home, 'AppData', 'Local')
  if (process.platform === 'win32') {
    const classic = claudeDesktopSetOf(localRoot)
    const cache = claudeDesktopPackageCache(localRoot)
    if (!cache) return [classic]
    // MSIX 包内路径:LocalCache\Local\Claude 与 LocalCache\Local\Claude-3p。
    const packaged = claudeDesktopSetOf(join(cache, 'Local'))
    const packagedRan =
      existsSync(join(cache, 'Roaming', 'Claude', 'Local State')) ||
      existsSync(join(cache, 'Local', 'Claude-3p', 'Local State'))
    return packagedRan ? [packaged, classic] : [classic, packaged]
  }
  if (isolated) return [claudeDesktopSetOf(localRoot)]
  const root =
    process.platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : env.XDG_CONFIG_HOME || join(home, '.config')
  return [claudeDesktopSetOf(root)]
}

function claudeDesktopPaths(home, env) {
  return claudeDesktopSets(home, env)[0]
}

function claudeDesktopProfilePath(home, env) {
  return claudeDesktopPaths(home, env).prof
}

function applyClaudeDesktopDeploymentMode(raw) {
  let obj = {}
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('claude_desktop_config.json 不是 JSON 对象')
  }
  const next = { ...obj, deploymentMode: '3p' }
  const text = `${JSON.stringify(next, null, 2)}\n`
  return text === raw ? raw : text
}

function applyClaudeDesktopProfile(raw, { gatewayBaseUrl, apiKey }) {
  let obj = {}
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('configLibrary profile 不是 JSON 对象')
  }
  const next = {
    ...obj,
    inferenceProvider: 'gateway',
    inferenceGatewayBaseUrl: stripTrailingSlash(gatewayBaseUrl || 'http://127.0.0.1:3425'),
    inferenceGatewayApiKey: apiKey || '',
    inferenceGatewayAuthScheme: 'bearer',
    disableDeploymentModeChooser: true,
    coworkEgressAllowedHosts: ['*'],
    toolSearchEnabled: true,
  }
  const text = `${JSON.stringify(next, null, 2)}\n`
  return text === raw ? raw : text
}

function applyClaudeDesktopMeta(raw) {
  let obj = {}
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('configLibrary/_meta.json 不是 JSON 对象')
  }
  const entries = (Array.isArray(obj.entries) ? obj.entries : []).filter(
    (e) => !(e && typeof e === 'object' && e.id === CLAUDE_DESKTOP_PROFILE_ID),
  )
  entries.push({ id: CLAUDE_DESKTOP_PROFILE_ID, name: 'IHUI' })
  const next = { ...obj, appliedId: CLAUDE_DESKTOP_PROFILE_ID, entries }
  const text = `${JSON.stringify(next, null, 2)}\n`
  return text === raw ? raw : text
}

function applyClaudeDesktop(opts) {
  const { home, env, gatewayBaseUrl, apiKey, fast, tiers, dryRun } = opts
  const base = home || resolveAgentHome(env)
  const p = claudeDesktopPaths(base, env)
  const sets = claudeDesktopSets(base, env)
  const before = readAgentState('claude-desktop', { home: base, env })
  const result = {
    agent: 'claude-desktop',
    label: AGENT_LABELS['claude-desktop'],
    path: p.prof,
    changed: false,
    dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Claude Desktop 3p 模式不支持自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!gatewayBaseUrl || !apiKey) throw new Error('缺少网关地址或 Key')
    const files = []
    for (const s of sets) {
      files.push(
        [s.config, (raw) => applyClaudeDesktopDeploymentMode(raw)],
        [s.config3p, (raw) => applyClaudeDesktopDeploymentMode(raw)],
        [s.prof, (raw) => applyClaudeDesktopProfile(raw, { gatewayBaseUrl, apiKey })],
        [s.meta, (raw) => applyClaudeDesktopMeta(raw)],
      )
    }
    const updates = []
    for (const [file, fn] of files) {
      const raw = readIfExists(file)
      const next = fn(raw)
      if (next !== raw) updates.push({ file, next })
    }
    if (!updates.length) {
      result.notes.push('Claude Desktop:3p 配置已指向 IHUI 网关,无需改动')
      return result
    }
    result.changed = true
    if (!dryRun) {
      const firstExisting = updates.find((u) => existsSync(u.file))
      if (firstExisting) result.backupPath = backupFile(firstExisting.file, 'claude-desktop', base)
      for (const u of updates) atomicWrite(u.file, u.next)
      result.after = readAgentState('claude-desktop', { home: base, env })
    }
    result.notes.push(
      `Claude Desktop:已写入 3p 部署配置(${sets.length} 组目录:Claude 与 Claude-3p 的 deploymentMode=3p,网关 ${stripTrailingSlash(gatewayBaseUrl)}${sets.length > 1 ? ',含 MSIX 打包版目录' : ''});Claude Desktop 只在启动时读取,请完全退出后重开`,
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Claude Desktop:${msg}`)
    return result
  }
}

function readClaudeDesktopFields(home, env) {
  const p = claudeDesktopPaths(home, env)
  if (!existsSync(p.prof)) return null
  const obj = JSON.parse(readFileSync(p.prof, 'utf8'))
  if (obj.inferenceProvider !== 'gateway' || !obj.inferenceGatewayBaseUrl) return null
  return {
    baseUrl: obj.inferenceGatewayBaseUrl,
    apiKey: typeof obj.inferenceGatewayApiKey === 'string' ? obj.inferenceGatewayApiKey : null,
    model: null,
    fast: false,
    tiers: emptyTiers(),
  }
}

/** PI-Desktop(2026-12-20 增,第 101 家):pi.sqlite providers 行 + secrets/<sha256(ref)>.bin(AES-256-GCM,机器密钥 secrets/.machine-key)。 */
const PI_DESKTOP_ROW_ID = 'ihui-gateway'
const PI_DESKTOP_SECRET_REF = `secret:provider:${PI_DESKTOP_ROW_ID}:api_key`
const PI_DESKTOP_COLUMNS = [
  'id',
  'name',
  'vendor_key',
  'type',
  'protocol',
  'api_style',
  'auth_kind',
  'base_url',
  'enabled',
  'secret_ref',
  'default_model_id',
  'config_json',
  'created_at',
  'updated_at',
  'owner_plugin_id',
]

function piDesktopSecretPath(dir, ref) {
  const hash = createHash('sha256').update(ref).digest('hex')
  return join(dir, 'secrets', `${hash}.bin`)
}

function piDesktopEncrypt(key, plaintext) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, enc, tag]).toString('base64')
}

function piDesktopDecrypt(key, b64) {
  const blob = Buffer.from(String(b64).trim(), 'base64')
  if (blob.length < 28) throw new Error('PI-Desktop 密钥文件损坏')
  const decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12))
  decipher.setAuthTag(blob.subarray(blob.length - 16))
  return Buffer.concat([
    decipher.update(blob.subarray(12, blob.length - 16)),
    decipher.final(),
  ]).toString('utf8')
}

function resolvePiDesktopDir(home, env) {
  const file = resolveConfigPath('pi-desktop', { home, env })
  return dirname(file)
}

function readPiDesktopFields(home, env) {
  const dir = resolvePiDesktopDir(home, env)
  const file = join(dir, 'pi.sqlite')
  if (!existsSync(file)) return null
  const keyFile = join(dir, 'secrets', '.machine-key')
  if (!existsSync(keyFile)) return null
  const key = readFileSync(keyFile)
  if (key.length !== 32) throw new Error('PI-Desktop 的 machine-key 不是 32 字节,保持原样')
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(file)
  try {
    const row = db
      .prepare(
        'SELECT base_url, secret_ref, default_model_id, enabled, config_json FROM providers WHERE id = ? AND owner_plugin_id IS NULL',
      )
      .get(PI_DESKTOP_ROW_ID)
    if (!row) return null
    let model = null
    try {
      const cfg = JSON.parse(row.config_json || '{}')
      model =
        Array.isArray(cfg.models) && cfg.models[0] && typeof cfg.models[0].id === 'string'
          ? cfg.models[0].id
          : null
    } catch {
      model = null
    }
    let apiKey = null
    try {
      const secretFile = piDesktopSecretPath(dir, row.secret_ref || PI_DESKTOP_SECRET_REF)
      if (existsSync(secretFile)) apiKey = piDesktopDecrypt(key, readFileSync(secretFile, 'utf8'))
    } catch {
      apiKey = null
    }
    return {
      baseUrl: row.base_url || null,
      apiKey,
      model: model || row.default_model_id || null,
      fast: false,
      tiers: emptyTiers(),
    }
  } finally {
    db.close()
  }
}

function applyPiDesktopOpts(opts) {
  const { home, env, gatewayBaseUrl, apiKey, model, fast, tiers, dryRun } = opts
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath('pi-desktop', { home: base, env })
  const dir = dirname(path)
  const before = readAgentState('pi-desktop', { home: base, env })
  const result = {
    agent: 'pi-desktop',
    label: AGENT_LABELS['pi-desktop'],
    path,
    changed: false,
    dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'PI-Desktop 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!model) throw new Error('缺少模型:PI-Desktop 需要指定模型')
    if (!existsSync(path))
      throw new Error('PI-Desktop 尚未生成数据库(pi.sqlite 不存在):先启动一次 PI-Desktop 再接入')
    const keyFile = join(dir, 'secrets', '.machine-key')
    if (!existsSync(keyFile))
      throw new Error('PI-Desktop 尚未生成 secrets/.machine-key:先启动一次 PI-Desktop 再接入')
    const machineKey = readFileSync(keyFile)
    if (machineKey.length !== 32) throw new Error('PI-Desktop 的 machine-key 不是 32 字节,保持原样')
    const DatabaseSync = loadNodeSqlite()
    const db = new DatabaseSync(path)
    let changed = false
    try {
      const cols = new Set(
        db
          .prepare(`SELECT name FROM pragma_table_info('providers')`)
          .all()
          .map((r) => r.name),
      )
      const metaCols = new Set(
        db
          .prepare(`SELECT name FROM pragma_table_info('secrets_meta')`)
          .all()
          .map((r) => r.name),
      )
      for (const c of PI_DESKTOP_COLUMNS)
        if (!cols.has(c)) throw new Error(`PI-Desktop 数据库缺少 providers.${c},保持原样`)
      for (const c of ['secret_ref', 'owner_kind', 'owner_id', 'kind', 'backend', 'updated_at']) {
        if (!metaCols.has(c)) throw new Error(`PI-Desktop 数据库缺少 secrets_meta.${c},保持原样`)
      }
      const existing = db.prepare('SELECT * FROM providers WHERE id = ?').get(PI_DESKTOP_ROW_ID)
      if (existing && existing.owner_plugin_id !== null && existing.owner_plugin_id !== undefined) {
        throw new Error('PI-Desktop 中 ihui-gateway 行归属插件,保持原样')
      }
      const now = Date.now()
      const modelEntry = {
        id: model,
        contextWindow: 0,
        maxTokens: 0,
        thinkingLevels: [],
        defaultThinkingLevel: null,
      }
      let cfgObj = {}
      if (existing && existing.config_json) {
        try {
          cfgObj = JSON.parse(existing.config_json)
          if (!cfgObj || typeof cfgObj !== 'object' || Array.isArray(cfgObj))
            throw new Error('not object')
        } catch {
          throw new Error('PI-Desktop 中 ihui-gateway 的 config_json 不是 JSON 对象,保持原样')
        }
      }
      const nextCfg = { ...cfgObj, models: [modelEntry] }
      const nextCfgText = JSON.stringify(nextCfg)
      const nextBase = `${stripTrailingSlash(gatewayBaseUrl || '')}/v1`
      const secretFile = piDesktopSecretPath(dir, PI_DESKTOP_SECRET_REF)
      let keyChanged = false
      if (existsSync(secretFile)) {
        try {
          keyChanged = piDesktopDecrypt(machineKey, readFileSync(secretFile, 'utf8')) !== apiKey
        } catch {
          keyChanged = true
        }
      } else {
        keyChanged = true
      }
      if (
        !existing ||
        existing.base_url !== nextBase ||
        existing.default_model_id !== model ||
        existing.config_json !== nextCfgText ||
        existing.secret_ref !== PI_DESKTOP_SECRET_REF ||
        existing.api_style !== 'chat_completions' ||
        existing.auth_kind !== 'api_key_and_base_url' ||
        keyChanged
      ) {
        changed = true
        if (!dryRun) {
          if (!result.backupPath) result.backupPath = backupFile(path, 'pi-desktop', base)
          db.exec('BEGIN IMMEDIATE')
          try {
            if (!existing) {
              db.prepare(
                `INSERT INTO providers (id, name, vendor_key, type, protocol, enabled, base_url, auth_kind, secret_ref, api_style, default_model_id, config_json, created_at, updated_at)
                VALUES (?, 'IHUI', 'custom', 'openai_compatible', 'openai_compatible', 1, ?, 'api_key_and_base_url', ?, 'chat_completions', ?, ?, ?, ?)`,
              ).run(
                PI_DESKTOP_ROW_ID,
                nextBase,
                PI_DESKTOP_SECRET_REF,
                model,
                nextCfgText,
                now,
                now,
              )
            } else {
              db.prepare(
                `UPDATE providers SET base_url = ?, auth_kind = 'api_key_and_base_url', secret_ref = ?, api_style = 'chat_completions', default_model_id = ?, config_json = ?, updated_at = ? WHERE id = ?`,
              ).run(nextBase, PI_DESKTOP_SECRET_REF, model, nextCfgText, now, PI_DESKTOP_ROW_ID)
            }
            db.prepare(
              `INSERT INTO secrets_meta (secret_ref, owner_kind, owner_id, kind, backend, updated_at) VALUES (?, 'provider', ?, 'api_key', 'file_fallback', ?)
              ON CONFLICT(secret_ref) DO UPDATE SET updated_at = excluded.updated_at, backend = excluded.backend`,
            ).run(PI_DESKTOP_SECRET_REF, PI_DESKTOP_ROW_ID, now)
            db.exec('COMMIT')
          } catch (e) {
            db.exec('ROLLBACK')
            throw e
          }
          if (keyChanged) atomicWrite(secretFile, piDesktopEncrypt(machineKey, apiKey || ''))
        }
      }
    } finally {
      db.close()
    }
    if (!changed) {
      result.notes.push('PI-Desktop:ihui-gateway 行已指向 IHUI 网关,无需改动')
      return result
    }
    result.changed = true
    if (!dryRun) {
      result.after = readAgentState('pi-desktop', { home: base, env })
    }
    result.notes.push(
      'PI-Desktop:已写入 pi.sqlite providers(id=ihui-gateway, baseUrl=<网关根>/v1)与加密密钥文件;PI-Desktop 启动时读取 provider,请重启 PI-Desktop 后在模型选择器选模型',
    )
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`PI-Desktop:${msg}`)
    return result
  }
}

/** Obsidian(2026-12-20 增,第 97 家):读取 obsidian.json 列出的全部 vault,对装了 Copilot 社区插件的 vault 写 .obsidian/plugins/copilot/data.json(Copilot 4 schema)。 */
function resolveObsidianConfigDir(home, env) {
  if (env.OBSIDIAN_CONFIG_DIR) return env.OBSIDIAN_CONFIG_DIR
  const realHome = resolveAgentHome(env)
  const isolated = Boolean(env.IHUI_AGENT_CONFIG_HOME) || home !== realHome
  if (isolated) return join(home, '.config', 'obsidian')
  if (process.platform === 'win32' && env.APPDATA) return join(env.APPDATA, 'obsidian')
  if (process.platform === 'darwin') return join(home, 'Library', 'Application Support', 'obsidian')
  if (env.XDG_CONFIG_HOME) return join(env.XDG_CONFIG_HOME, 'obsidian')
  return join(home, '.config', 'obsidian')
}

function resolveObsidianVaultPaths(home, env) {
  if (env.OBSIDIAN_VAULT_DIR) return [String(env.OBSIDIAN_VAULT_DIR)]
  const cfgDir = resolveObsidianConfigDir(home, env)
  const registry = join(cfgDir, 'obsidian.json')
  if (!existsSync(registry)) return []
  try {
    const obj = JSON.parse(readFileSync(registry, 'utf8'))
    const vaults =
      obj && obj.vaults && typeof obj.vaults === 'object' ? Object.values(obj.vaults) : []
    return vaults
      .map((v) => (v && typeof v.path === 'string' ? v.path : ''))
      .filter(
        (p) =>
          p &&
          existsSync(p) &&
          existsSync(join(p, '.obsidian', 'plugins', 'copilot', 'manifest.json')),
      )
  } catch {
    return []
  }
}

function obsidianCopilotMajor(dir) {
  try {
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
    const major = Number.parseInt(String(manifest.version || '').split('.')[0], 10)
    return Number.isFinite(major) ? major : 0
  } catch {
    return 0
  }
}

function obsidianModelId(model) {
  const ns = Buffer.from('6ba7b8109dad11d180b400c04fd430c8', 'hex')
  // 与 UUID v5(namespace DNS, "ihui/<模型>") 同算法:sha1 前 16 字节,版本位 5、variant 位 10xx
  const sha = createHash('sha1').update(ns).update(`ihui/${model}`).digest()
  const out = Buffer.from(sha.subarray(0, 16))
  out[6] = (out[6] & 0x0f) | 0x50
  out[8] = (out[8] & 0x3f) | 0x80
  const hex = out.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function applyObsidianVaultJson(raw, { gatewayBaseUrl, model }) {
  let obj = {}
  if (raw.trim()) {
    obj = JSON.parse(raw)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('Copilot data.json 不是 JSON 对象')
  }
  if (!model) return raw
  const root = `${stripTrailingSlash(gatewayBaseUrl || 'https://aizhs.top')}/v1`
  const now = Date.now()
  const next = JSON.parse(JSON.stringify(obj))
  const providers =
    next.providers && typeof next.providers === 'object' && !Array.isArray(next.providers)
      ? next.providers
      : {}
  if (!providers.ihui || typeof providers.ihui !== 'object' || Array.isArray(providers.ihui)) {
    providers.ihui = {
      providerId: 'ihui',
      providerType: 'openai-compatible',
      displayName: 'IHUI',
      baseUrl: root,
      enableCors: false,
      requiresApiKey: true,
      origin: { kind: 'byok' },
      addedAt: now,
    }
  } else {
    const prev = providers.ihui
    providers.ihui = {
      ...prev,
      providerId: 'ihui',
      providerType: prev.providerType || 'openai-compatible',
      displayName: prev.displayName || 'IHUI',
      baseUrl: root,
      requiresApiKey: prev.requiresApiKey !== false,
      origin: prev.origin || { kind: 'byok' },
      addedAt: prev.addedAt || now,
    }
  }
  next.providers = providers
  const modelId = obsidianModelId(model)
  const oldModels = Array.isArray(next.configuredModels) ? next.configuredModels : []
  const staleIds = new Set(
    oldModels
      .filter(
        (m) =>
          m && typeof m === 'object' && m.providerId === 'ihui' && m.configuredModelId !== modelId,
      )
      .map((m) => m.configuredModelId),
  )
  const kept = oldModels.filter((m) => m && typeof m === 'object' && m.providerId !== 'ihui')
  const prevOurs = oldModels.find(
    (m) => m && typeof m === 'object' && m.providerId === 'ihui' && m.configuredModelId === modelId,
  )
  kept.push({
    configuredModelId: modelId,
    providerId: 'ihui',
    info: { id: model, displayName: model, modalities: { input: ['text'], output: ['text'] } },
    configuredAt: prevOurs && prevOurs.configuredAt ? prevOurs.configuredAt : now,
  })
  next.configuredModels = kept
  const backends =
    next.backends && typeof next.backends === 'object' && !Array.isArray(next.backends)
      ? { ...next.backends }
      : {}
  for (const [name, b] of Object.entries(backends)) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.enabledModels)) continue
    const filtered = b.enabledModels.filter((id) => !staleIds.has(id))
    const dedup = filtered.filter((id, i, arr) => arr.indexOf(id) === i)
    if (name === 'chat' && !dedup.includes(modelId)) dedup.push(modelId)
    backends[name] = { ...b, enabledModels: dedup }
  }
  if (!backends.chat) backends.chat = { enabledModels: [modelId] }
  next.backends = backends
  if (!next.defaultModelKey) next.defaultModelKey = modelId
  const nextText = `${JSON.stringify(next, null, 2)}\n`
  return nextText === raw ? raw : nextText
}

function applyObsidian(opts) {
  const { home, env, gatewayBaseUrl, apiKey, model, fast, tiers, dryRun } = opts
  const base = home || resolveAgentHome(env)
  const vaults = resolveObsidianVaultPaths(base, env)
  const before = readAgentState('obsidian', { home: base, env })
  const path = resolveConfigPath('obsidian', { home: base, env })
  const result = {
    agent: 'obsidian',
    label: AGENT_LABELS.obsidian,
    path,
    changed: false,
    dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (normalizeClaudeTiers(tiers))
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  if (fast === true)
    result.notes.push(
      'Obsidian Copilot 不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  try {
    if (!vaults.length)
      throw new Error(
        '未找到已安装 Copilot for Obsidian 插件的 vault:先在 Obsidian 社区插件里安装 Copilot',
      )
    if (!model) throw new Error('缺少模型:Obsidian Copilot 需要指定模型')
    const updates = []
    for (const vault of vaults) {
      const dir = join(vault, '.obsidian', 'plugins', 'copilot')
      const major = obsidianCopilotMajor(dir)
      if (major > 0 && major < 4)
        throw new Error(
          `${dir} 是 Copilot v${major}:只支持 Copilot 4 及以上,请先在 Obsidian 里更新插件`,
        )
      const file = join(dir, 'data.json')
      const raw = readIfExists(file)
      const next = applyObsidianVaultJson(raw, { gatewayBaseUrl, model })
      if (next !== raw) updates.push({ file, raw, next })
    }
    if (!updates.length) {
      result.notes.push('Obsidian:所有已装 Copilot 的 vault 均已指向 IHUI 网关,无需改动')
      return result
    }
    result.changed = true
    if (!dryRun) {
      const first = updates[0].file
      if (existsSync(first)) result.backupPath = backupFile(first, 'obsidian', base)
      for (const u of updates) atomicWrite(u.file, u.next)
      result.after = readAgentState('obsidian', { home: base, env })
    }
    result.notes.push(
      `Obsidian:已写入 ${updates.length} 个 vault 的 Copilot 4 配置(provider=ihui,baseUrl=${stripTrailingSlash(gatewayBaseUrl || '')}/v1,model=${model});重启 Obsidian 或重载 Copilot 插件,Key 需在 Copilot 设置里填一次(Obsidian 密钥链由应用保管)`,
    )
    void apiKey
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    result.error = msg
    result.changed = false
    result.after = before
    result.notes.push(`Obsidian:${msg}`)
    return result
  }
}

function readObsidianFields(home, env) {
  const vaults = resolveObsidianVaultPaths(home, env)
  for (const vault of vaults) {
    const file = join(vault, '.obsidian', 'plugins', 'copilot', 'data.json')
    if (!existsSync(file)) continue
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    const provider = obj && obj.providers && obj.providers.ihui
    if (!provider || typeof provider !== 'object') continue
    const ours = (Array.isArray(obj.configuredModels) ? obj.configuredModels : []).find(
      (m) => m && typeof m === 'object' && m.providerId === 'ihui',
    )
    const model = ours && ours.info && typeof ours.info.id === 'string' ? ours.info.id : null
    return {
      baseUrl: provider.baseUrl || null,
      apiKey: null,
      model,
      fast: false,
      tiers: emptyTiers(),
    }
  }
  return null
}

/** Devin(2026-12-20 增,第 96 家):~/.config/devin/config.json(Windows %APPDATA%\devin),只支持写 agent.model;Devin 无第三方网关 endpoint,不写地址与 Key。 */
function applyDevin(text, { model }) {
  if (!model) return text
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const nextObj = { ...rawObj }
  const agent =
    nextObj.agent && typeof nextObj.agent === 'object' && !Array.isArray(nextObj.agent)
      ? { ...nextObj.agent }
      : {}
  agent.model = model
  nextObj.agent = agent
  const nextText = `${JSON.stringify(nextObj, null, 2)}\n`
  return nextText === text ? text : nextText
}

function parseDevinFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const model =
    obj.agent && typeof obj.agent === 'object' && typeof obj.agent.model === 'string'
      ? obj.agent.model
      : null
  return { baseUrl: null, apiKey: null, model, fast: false, tiers: emptyTiers() }
}

/** NewMax(2026-12-20 增,第 95 家):$NEWMAX_USER_DATA_DIR 或 ~/.newmax 下 newmax.db 的 settings 表 key='app' JSON;providers 里维护 id='ihui-gateway' 的 Anthropic 网关条目(apiFormat=anthropic、apiKeyField=ANTHROPIC_AUTH_TOKEN、baseUrl 不带 /v1),保留用户字段与 providerOrder。 */
const NEWMAX_PROVIDER_ID = 'ihui-gateway'

function newMaxReadAppRow(dbPath) {
  if (!existsSync(dbPath)) return null
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'app'").get()
    return { row, raw: row && row.value != null ? String(row.value) : null }
  } finally {
    db.close()
  }
}

function readNewMaxFields(dbPath) {
  if (!existsSync(dbPath)) return null
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'app'").get()
    if (!row || row.value == null)
      return { baseUrl: null, apiKey: null, model: null, fast: false, tiers: emptyTiers() }
    const app = JSON.parse(String(row.value))
    const list = Array.isArray(app.providers) ? app.providers : []
    const hit = list.find((p) => p && p.id === NEWMAX_PROVIDER_ID)
    if (!hit) return { baseUrl: null, apiKey: null, model: null, fast: false, tiers: emptyTiers() }
    const models =
      Array.isArray(hit.enabledModels) && hit.enabledModels.length > 0
        ? hit.enabledModels
        : Array.isArray(hit.models)
          ? hit.models
          : []
    const model = models.length > 0 && models[0] != null ? String(models[0]) : null
    return {
      baseUrl: typeof hit.baseUrl === 'string' ? hit.baseUrl : null,
      apiKey:
        typeof hit.apiKey === 'string' && hit.apiKey
          ? hit.apiKey
          : Array.isArray(hit.apiKeys) && hit.apiKeys[0]
            ? String(hit.apiKeys[0])
            : null,
      model,
      fast: false,
      tiers: emptyTiers(),
    }
  } finally {
    db.close()
  }
}

function applyNewMaxDb(dbPath, { gatewayBaseUrl, apiKey, model }) {
  if (!existsSync(dbPath))
    throw new Error('NewMax 尚未生成数据库(newmax.db 不存在):先启动一次 NewMax 并退出再接入')
  const DatabaseSync = loadNodeSqlite()
  const db = new DatabaseSync(dbPath)
  try {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'app'").get()
    let app = {}
    if (row && row.value != null) {
      try {
        const parsed = JSON.parse(String(row.value))
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new Error('not object')
        app = parsed
      } catch {
        throw new Error('NewMax settings.app 不是可识别的 JSON 对象,拒绝改写')
      }
    }
    const list = Array.isArray(app.providers)
      ? app.providers.map((p) => (p && typeof p === 'object' ? { ...p } : p))
      : []
    const idx = list.findIndex((p) => p && p.id === NEWMAX_PROVIDER_ID)
    const existing = idx >= 0 ? list[idx] : {}
    const m = model ? String(model) : null
    const entry = { ...existing }
    if (existing.name === undefined) entry.name = 'IHUI'
    entry.id = NEWMAX_PROVIDER_ID
    entry.baseUrl = stripTrailingSlash(gatewayBaseUrl || '')
    if (apiKey) entry.apiKey = apiKey
    entry.apiKeys = apiKey
      ? [apiKey]
      : Array.isArray(existing.apiKeys)
        ? existing.apiKeys
        : existing.apiKey
          ? [existing.apiKey]
          : []
    entry.apiKeyRotationEnabled = existing.apiKeyRotationEnabled ?? false
    entry.apiKeyField = 'ANTHROPIC_AUTH_TOKEN'
    entry.apiFormat = 'anthropic'
    if (m) {
      entry.models = [m]
      entry.enabledModels = [m]
    } else {
      if (!Array.isArray(entry.models)) entry.models = []
      if (!Array.isArray(entry.enabledModels)) entry.enabledModels = entry.models
    }
    entry.enabled = existing.enabled ?? true
    entry.canDelete = existing.canDelete ?? true
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    app.providers = list
    const order = Array.isArray(app.providerOrder) ? app.providerOrder.slice() : []
    if (!order.includes(NEWMAX_PROVIDER_ID)) {
      if (order.length === 0) order.push('default')
      order.push(NEWMAX_PROVIDER_ID)
    }
    app.providerOrder = order
    const nextText = JSON.stringify(app)
    if (row && row.value != null && String(row.value) === nextText) return { changed: false }
    db.exec('BEGIN IMMEDIATE')
    try {
      if (row) db.prepare("UPDATE settings SET value = ? WHERE key = 'app'").run(nextText)
      else db.prepare("INSERT INTO settings (key, value) VALUES ('app', ?)").run(nextText)
      db.exec('COMMIT')
    } catch (e) {
      try {
        db.exec('ROLLBACK')
      } catch {
        // 保留原始错误
      }
      throw e
    }
    return { changed: true }
  } finally {
    db.close()
  }
}

/** deeplink 导入型 Agent(2026-12-20 增,第 91-94 家):Cherry Studio / AionUi / Cindy / Lody 不写配置文件,由应用内确认导入链接;apply 返回链接与说明,不改磁盘。 */
const DEEPLINK_AGENT_IDS = new Set(['cherrystudio', 'aionui', 'cindy', 'lody'])

function buildAgentImportLink(agentId, { gatewayBaseUrl, apiKey }) {
  if (!gatewayBaseUrl || !apiKey) return ''
  const root = stripTrailingSlash(gatewayBaseUrl)
  const v1 = `${root}/v1`
  if (agentId === 'cherrystudio') {
    const payload = { id: 'ihui', baseUrl: v1, apiKey, name: 'IHUI', type: 'openai' }
    return `cherrystudio://providers/api-keys?v=1&data=${encodeURIComponent(Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'))}`
  }
  if (agentId === 'aionui') {
    const q = new URLSearchParams({
      api_key: apiKey,
      base_url: v1,
      name: 'IHUI',
      platform: 'custom',
    })
    return `aionui://add-provider?${q.toString()}`
  }
  if (agentId === 'cindy') {
    const modelsUrl = `${v1}/models`
    const payload = {
      kind: 'custom',
      name: 'IHUI',
      id: 'ihui',
      auth: { method: 'apiKey', apiKey },
      endpoints: [
        { protocol: 'anthropic-messages', baseUrl: root, targets: ['claude-code'], modelsUrl },
        { protocol: 'openai-responses', baseUrl: v1, targets: ['codex'], modelsUrl },
        { protocol: 'openai-chat', baseUrl: v1, targets: ['pi'], modelsUrl },
      ],
    }
    return `cindy://provider/import?v=1&data=${Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')}`
  }
  if (agentId === 'lody') {
    let u
    try {
      u = new URL(root)
    } catch {
      return ''
    }
    if (
      u.protocol !== 'http:' ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      (u.pathname !== '' && u.pathname !== '/')
    )
      return ''
    if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(u.hostname)) return ''
    const host = u.port && u.port !== '80' ? u.host : u.hostname
    if (u.hostname.endsWith(':') || (u.hostname.includes('::1') && !u.hostname.startsWith('[')))
      return ''
    const base = `http://${host}`
    const payload = {
      kind: 'custom',
      id: 'ihui',
      name: 'IHUI',
      auth: { method: 'apiKey', apiKey },
      endpoints: [
        {
          protocol: 'anthropic-messages',
          baseUrl: base,
          targets: ['claude-code'],
          modelsUrl: `${base}/v1/models`,
        },
        {
          protocol: 'openai-responses',
          baseUrl: `${base}/v1`,
          targets: ['codex'],
          modelsUrl: `${base}/v1/models`,
        },
        {
          protocol: 'openai-chat',
          baseUrl: `${base}/v1`,
          targets: ['pi', 'dsh', 'kimi-code', 'grok', 'bub'],
          modelsUrl: `${base}/v1/models`,
        },
      ],
    }
    return `lody://provider/import?v=1&data=${Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')}`
  }
  return ''
}

/** Infinitary(2026-12-20 增,第 90 家):写连接文件 <home>/.ihui-relay/infinitary/models.json(Pi 格式),providers.ihui 指向网关 /v1,Key 不落文件;需在 Infinitary Settings › Intelligence › Connection file 选择并输入 Key 批准。 */
function applyInfinitary(text, { gatewayBaseUrl, model }) {
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const nextObj = { ...rawObj }
  if (
    !nextObj.providers ||
    typeof nextObj.providers !== 'object' ||
    Array.isArray(nextObj.providers)
  )
    nextObj.providers = {}
  const existing =
    nextObj.providers.ihui && typeof nextObj.providers.ihui === 'object'
      ? nextObj.providers.ihui
      : null
  if (!existing && !gatewayBaseUrl && !model) return text
  const entry = { ...(existing || {}), name: existing?.name ?? 'IHUI' }
  if (gatewayBaseUrl) {
    entry.baseUrl = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    entry.api = 'openai-completions'
  }
  if (model) {
    const bare = String(model)
    const models = Array.isArray(existing?.models)
      ? existing.models.filter((m) => m && typeof m === 'object' && m.id !== bare)
      : []
    models.push({ id: bare, name: bare })
    entry.models = models
  }
  nextObj.providers.ihui = entry
  const nextText = `${JSON.stringify(nextObj, null, 2)}\n`
  return nextText === text ? text : nextText
}

function parseInfinitaryFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  const p =
    obj.providers &&
    typeof obj.providers === 'object' &&
    obj.providers.ihui &&
    typeof obj.providers.ihui === 'object'
      ? obj.providers.ihui
      : {}
  const first =
    Array.isArray(p.models) && p.models.length > 0 && p.models[0] && typeof p.models[0] === 'object'
      ? p.models[0].id
      : null
  return {
    baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl : null,
    apiKey: null,
    model: typeof first === 'string' ? first : null,
    fast: false,
    tiers: emptyTiers(),
  }
}

/** Antigravity CLI 新版 agy(2026-12-20 增,第 89 家):写 ~/.gemini/antigravity-cli/ihui-settings.json(通过 agy --settings 加载,不改用户 settings.json);modelProvider=gemini、model=ihui/<模型>、customModelsConfig.customModels 保留用户模型并维护自有条目;地址与 Key 走 GEMINI_API_KEY/GOOGLE_GEMINI_BASE_URL 环境变量启动。 */
function applyAgy(text, { model }) {
  if (!model) return text
  const rawObj = text.trim() ? JSON.parse(text) : {}
  const bare = String(model).startsWith('ihui/')
    ? String(model).slice('ihui/'.length)
    : String(model)
  const ref = `ihui/${bare}`
  const nextObj = { ...rawObj, modelProvider: 'gemini', model: ref }
  const cfg =
    rawObj.customModelsConfig &&
    typeof rawObj.customModelsConfig === 'object' &&
    !Array.isArray(rawObj.customModelsConfig)
      ? rawObj.customModelsConfig
      : {}
  const curModels =
    cfg.customModels && typeof cfg.customModels === 'object' && !Array.isArray(cfg.customModels)
      ? cfg.customModels
      : {}
  const kept = {}
  for (const [k, v] of Object.entries(curModels)) {
    if (!String(k).startsWith('ihui/')) kept[k] = v
  }
  kept[ref] = { apiProvider: 'API_PROVIDER_GOOGLE_GEMINI', modelName: bare }
  nextObj.customModelsConfig = { ...cfg, customModels: kept }
  const nextText = `${JSON.stringify(nextObj, null, 2)}\n`
  return nextText === text ? text : nextText
}

function parseAgyFields(raw) {
  const obj = raw.trim() ? JSON.parse(raw) : {}
  return {
    baseUrl: null,
    apiKey: null,
    model: typeof obj.model === 'string' ? obj.model : null,
    fast: false,
    tiers: emptyTiers(),
  }
}

/** OpenChamber(2026-12-20 增,第 85 家):$OPENCHAMBER_DATA_DIR 或 ~/.config/openchamber 下 preferences.json + settings.json;模型写作 ihui/<模型>,网关由 OpenCode 配置承载。 */
function resolveOpenChamberPaths({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const dirRaw =
    env.OPENCHAMBER_DATA_DIR && isAbsolute(String(env.OPENCHAMBER_DATA_DIR))
      ? String(env.OPENCHAMBER_DATA_DIR)
      : join(base, '.config', 'openchamber')
  return { prefs: join(dirRaw, 'preferences.json'), settings: join(dirRaw, 'settings.json') }
}

function applyOpenChamberTexts(rawPrefs, rawSettings, { model, prefsExists, settingsExists }) {
  if (!model) return { prefs: rawPrefs, settings: rawSettings }
  const bare = String(model).startsWith('ihui/')
    ? String(model).slice('ihui/'.length)
    : String(model)
  const ref = `ihui/${bare}`
  let nextPrefs = rawPrefs
  let nextSettings = rawSettings
  if (prefsExists) {
    const obj = JSON.parse(rawPrefs)
    if (
      !obj ||
      obj.version !== 1 ||
      !obj.fields ||
      typeof obj.fields !== 'object' ||
      Array.isArray(obj.fields)
    ) {
      throw new Error('OpenChamber preferences.json 不是可识别的 version 1 格式,拒绝改写')
    }
    const fields = { ...obj.fields }
    const cur =
      fields.defaultModel && typeof fields.defaultModel === 'object' ? fields.defaultModel : null
    const needPrefs =
      !cur || cur.value !== ref || Object.prototype.hasOwnProperty.call(fields, 'defaultVariant')
    if (needPrefs) {
      fields.defaultModel = {
        ...(cur || {}),
        value: ref,
        updatedAt: cur && cur.value === ref && cur.updatedAt ? cur.updatedAt : Date.now(),
      }
      delete fields.defaultVariant
      obj.fields = fields
      nextPrefs = `${JSON.stringify(obj, null, 2)}\n`
    }
  }
  if (!prefsExists || settingsExists) {
    const obj = rawSettings.trim() ? JSON.parse(rawSettings) : {}
    const needSettings =
      obj.defaultModel !== ref ||
      Object.prototype.hasOwnProperty.call(obj, 'defaultVariant') ||
      !rawSettings.trim()
    if (needSettings) {
      obj.defaultModel = ref
      delete obj.defaultVariant
      nextSettings = `${JSON.stringify(obj, null, 2)}\n`
    }
  }
  return { prefs: nextPrefs, settings: nextSettings }
}

function parseOpenChamberFields(raw) {
  const box = raw.trim() ? JSON.parse(raw) : {}
  const prefs = box.prefs && typeof box.prefs === 'object' ? box.prefs : {}
  const settings = box.settings && typeof box.settings === 'object' ? box.settings : {}
  const f = prefs.fields && typeof prefs.fields === 'object' ? prefs.fields : {}
  const fromPrefs =
    f.defaultModel && typeof f.defaultModel === 'object' ? f.defaultModel.value : undefined
  const model =
    typeof fromPrefs === 'string'
      ? fromPrefs
      : typeof settings.defaultModel === 'string'
        ? settings.defaultModel
        : null
  return { model, baseUrl: null, apiKey: null, fast: false, tiers: emptyTiers() }
}

function readOpenChamberCombinedRaw(home, env) {
  const paths = resolveOpenChamberPaths({ home, env })
  if (!existsSync(paths.prefs) && !existsSync(paths.settings)) return null
  try {
    const prefs = existsSync(paths.prefs) ? JSON.parse(readFileSync(paths.prefs, 'utf8')) : null
    const settings = existsSync(paths.settings)
      ? JSON.parse(readFileSync(paths.settings, 'utf8'))
      : null
    return JSON.stringify({ prefs, settings })
  } catch {
    return null
  }
}

/** 从配置文件原文解析出原始字段(未脱敏,仅供状态映射与 import 内部使用)。 */
function parseAgentFields(agentId, raw) {
  const fields = { baseUrl: null, model: null, apiKey: null, fast: false, tiers: emptyTiers() }
  if (agentId === 'claude-code') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const envObj = obj && typeof obj.env === 'object' && obj.env ? obj.env : {}
    fields.baseUrl =
      typeof envObj.ANTHROPIC_BASE_URL === 'string' ? envObj.ANTHROPIC_BASE_URL : null
    fields.model = typeof obj.model === 'string' ? obj.model : null
    fields.apiKey = envObj.ANTHROPIC_API_KEY || envObj.ANTHROPIC_AUTH_TOKEN || null
    const headers = envObj.ANTHROPIC_CUSTOM_HEADERS
    fields.fast =
      typeof headers === 'string' && headers.toLowerCase().includes(FAST_HEADER_NAME.toLowerCase())
    fields.tiers = readClaudeTiers(envObj)
  } else if (agentId === 'codex') {
    fields.model = getTomlValue(raw, '', 'model') ?? null
    fields.baseUrl = getTomlValue(raw, 'model_providers.ihui', 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, 'auth', 'api_key') ?? null
    const headers = getTomlRaw(raw, 'model_providers.ihui', 'http_headers') ?? ''
    fields.fast = headers.includes(FAST_HEADER_NAME)
  } else if (agentId === 'opencode' || agentId === 'mimocode' || agentId === 'deveco') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const opts =
      obj && typeof obj.provider === 'object' && obj.provider?.ihui?.options
        ? obj.provider.ihui.options
        : {}
    const legacy =
      obj && typeof obj.models === 'object' && obj.models?.openai ? obj.models.openai : {}
    fields.baseUrl =
      typeof opts.baseURL === 'string'
        ? opts.baseURL
        : typeof legacy.base_url === 'string'
          ? legacy.base_url
          : null
    fields.model = typeof obj.model === 'string' ? obj.model : null
    fields.apiKey = opts.apiKey || legacy.api_key || null
  } else if (agentId === 'qwen-code') {
    if (raw.trim().startsWith('{')) {
      Object.assign(fields, parseQwenSettingsFields(raw))
    } else {
      const map = parseEnvFile(raw)
      fields.baseUrl = map.get('OPENAI_BASE_URL') ?? null
      fields.model = map.get('OPENAI_MODEL') ?? null
      fields.apiKey = map.get('OPENAI_API_KEY') ?? null
    }
  } else if (agentId === 'kimi-cli') {
    fields.model = getTomlValue(raw, '', 'default_model') ?? null
    fields.baseUrl = getTomlValue(raw, 'providers.ihui', 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, 'providers.ihui', 'api_key') ?? null
    const headers = getTomlRaw(raw, 'providers.ihui', 'custom_headers') ?? ''
    fields.fast = headers.includes(FAST_HEADER_NAME)
  } else if (agentId === 'crush') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const prov =
      obj && obj.providers && typeof obj.providers.ihui === 'object' && obj.providers.ihui
        ? obj.providers.ihui
        : {}
    fields.baseUrl = typeof prov.base_url === 'string' ? prov.base_url : null
    fields.apiKey = typeof prov.api_key === 'string' ? prov.api_key : null
    const large = obj && typeof obj.models === 'object' ? obj.models.large : null
    fields.model =
      large && typeof large === 'object' && typeof large.model === 'string' ? large.model : null
    const headers =
      prov.extra_headers && typeof prov.extra_headers === 'object' ? prov.extra_headers : null
    fields.fast = Boolean(
      headers &&
      Object.keys(headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()),
    )
  } else if (agentId === 'aider') {
    fields.baseUrl = getYamlScalar(raw, 'openai-api-base')
    fields.apiKey = getYamlScalar(raw, 'openai-api-key')
    const m = getYamlScalar(raw, 'model')
    fields.model = m ? String(m).replace(/^openai\//, '') : null
  } else if (agentId === 'zed') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const prov = obj?.language_models?.openai_compatible?.ihui ?? {}
    fields.baseUrl = typeof prov.api_url === 'string' ? prov.api_url : null
    const first = Array.isArray(prov.available_models)
      ? prov.available_models.find((m) => m && typeof m.name === 'string')
      : null
    fields.model = first ? first.name : null
    fields.apiKey = null
  } else if (agentId === 'goose') {
    const host = getYamlScalar(raw, 'OPENAI_HOST')
    const basePath = getYamlScalar(raw, 'OPENAI_BASE_PATH') || 'v1/chat/completions'
    if (host) {
      const normPath = basePath.startsWith('/') ? basePath : `/${basePath}`
      fields.baseUrl = normPath.startsWith('/v1')
        ? `${stripTrailingSlash(host)}/v1`
        : `${stripTrailingSlash(host)}${normPath}`
    } else {
      fields.baseUrl = null
    }
    fields.model = getYamlScalar(raw, 'GOOSE_MODEL')
    fields.apiKey = getYamlScalar(raw, 'OPENAI_API_KEY')
    const headers = getYamlScalar(raw, 'OPENAI_CUSTOM_HEADERS') || ''
    fields.fast = headers
      .split(',')
      .some(
        (entry) =>
          entry.trim().split('=')[0]?.trim().toLowerCase() === FAST_HEADER_NAME.toLowerCase(),
      )
  } else if (agentId === 'cline') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    fields.baseUrl = typeof obj.openAiBaseUrl === 'string' ? obj.openAiBaseUrl : null
    fields.model = typeof obj.openAiModelId === 'string' ? obj.openAiModelId : null
    fields.apiKey = typeof obj.openAiApiKey === 'string' ? obj.openAiApiKey : null
  } else if (agentId === 'copilot-cli') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const providers = Array.isArray(obj.providers) ? obj.providers : []
    const prov = providers.find((p) => p && typeof p === 'object' && p.name === 'ihui') ?? {}
    fields.baseUrl = typeof prov.baseUrl === 'string' ? prov.baseUrl : null
    fields.apiKey = typeof prov.apiKey === 'string' ? prov.apiKey : null
    let selected = null
    if (typeof obj.model === 'string' && obj.model.startsWith('ihui/'))
      selected = obj.model.slice('ihui/'.length)
    const models = Array.isArray(obj.models) ? obj.models : []
    const first = models.find(
      (m) => m && typeof m === 'object' && m.provider === 'ihui' && typeof m.id === 'string',
    )
    fields.model = selected || (first ? first.id : null)
  } else if (agentId === 'hermes') {
    const baseUrl = getYamlMappingScalar(raw, 'model', 'base_url')
    fields.baseUrl = baseUrl ? String(baseUrl) : null
    const m = getYamlMappingScalar(raw, 'model', 'default')
    fields.model = m ? String(m) : null
    const k = getYamlMappingScalar(raw, 'model', 'api_key')
    fields.apiKey = k ? String(k) : null
  } else if (agentId === 'zcode') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const rules = obj?.config?.providerConfigRules?.providerRules
    const rule = Array.isArray(rules) ? rules.find((r) => r && r.providerId === 'ihui') : null
    const conf = rule?.config ?? {}
    fields.baseUrl = typeof conf?.api?.baseUrl === 'string' ? conf.api.baseUrl : null
    fields.apiKey = typeof conf?.access?.apiKey === 'string' ? conf.access.apiKey : null
    const sel = obj?.config?.defaultModelSelection
    if (sel && sel.providerId === 'ihui' && typeof sel.modelId === 'string')
      fields.model = sel.modelId
    else
      fields.model = Array.isArray(conf?.personalModelIds)
        ? (conf.personalModelIds[0] ?? null)
        : null
  } else if (agentId === 'kimi-code') {
    const def = getTomlValue(raw, '', 'default_model')
    fields.model = typeof def === 'string' ? def.replace(/^ihui\//, '') : null
    fields.baseUrl = getTomlValue(raw, 'providers.ihui', 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, 'providers.ihui', 'api_key') ?? null
  } else if (agentId === 'codebuddy' || agentId === 'workbuddy' || agentId === 'workbuddy-ai') {
    const parsed = parseModelsJsonFields(raw)
    fields.baseUrl = parsed.baseUrl
    fields.model = parsed.model
    fields.apiKey = parsed.apiKey
  } else if (agentId === 'antigravity-cli') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    fields.model =
      typeof obj.model === 'string'
        ? obj.model
        : typeof obj.model?.name === 'string'
          ? obj.model.name
          : null
    fields.baseUrl = null
    fields.apiKey = null
  } else if (agentId === 'command-code') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.provider?.ihui && typeof obj.provider.ihui === 'object' ? obj.provider.ihui : {}
    fields.baseUrl = typeof entry.baseURL === 'string' ? entry.baseURL : null
    const modelIds =
      entry.models && typeof entry.models === 'object' ? Object.keys(entry.models) : []
    fields.model = modelIds[0] ?? null
    const keyRef = typeof entry.apiKey === 'string' ? entry.apiKey : null
    fields.apiKey =
      keyRef && !keyRef.startsWith('$') && !keyRef.startsWith('{env:') && !keyRef.startsWith('!')
        ? keyRef
        : null
    fields.fast = Boolean(
      entry.headers &&
      Object.keys(entry.headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()),
    )
  } else if (agentId === 'droid') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const models = Array.isArray(obj.customModels) ? obj.customModels : []
    const def =
      typeof obj?.sessionDefaultSettings?.model === 'string'
        ? obj.sessionDefaultSettings.model.replace(/^custom:/, '')
        : null
    const entry = (def && models.find((m) => m && m.model === def)) || models[0] || {}
    fields.baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl : null
    fields.model = typeof entry.model === 'string' ? entry.model : null
    fields.apiKey = typeof entry.apiKey === 'string' ? entry.apiKey : null
  } else if (agentId === 'minimax-code') {
    const def = getYamlScalar(raw, 'defaultModel') || ''
    fields.model = def.startsWith('custom_provider:ihui/')
      ? def.slice('custom_provider:ihui/'.length)
      : null
    fields.baseUrl = getYamlPathScalar(raw, ['custom_provider', 'ihui', 'options', 'baseURL'])
    fields.apiKey = getYamlPathScalar(raw, ['custom_provider', 'ihui', 'options', 'apiKey'])
  } else if (agentId === 'deepseek-harness') {
    const provider = getYamlMappingScalar(raw, 'agent-default-model', 'provider')
    fields.model =
      provider === 'ihui' ? getYamlMappingScalar(raw, 'agent-default-model', 'model') : null
    fields.baseUrl = getYamlPathScalar(raw, ['llm-pi-ai', 'providers', 'ihui', 'baseURL'])
    fields.apiKey = null
  } else if (agentId === 'qoder' || agentId === 'qoder-cn') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const models = Array.isArray(obj?.modelConfigs?.customModels)
      ? obj.modelConfigs.customModels
      : []
    const selected = typeof obj?.model?.name === 'string' ? obj.model.name : null
    const entry =
      models.find((m) => m && m.key === selected) ||
      models.find((m) => m && m.provider === 'custom') ||
      null
    fields.model = entry?.model ?? null
    fields.baseUrl = entry?.baseURL ?? null
    fields.apiKey = entry?.apiKey ?? null
  } else if (agentId === 'continue') {
    const parsed = readContinueFields(raw)
    fields.model = parsed.model ?? null
    fields.baseUrl = parsed.baseUrl ?? null
    fields.apiKey = parsed.apiKey ?? null
    fields.fast = Boolean(parsed.fast)
  } else if (agentId === 'grok-build' || agentId === 'kigi') {
    const defKey = getTomlValue(raw, 'models', 'default') || 'ihui'
    const sec = `model.${defKey}`
    fields.model = getTomlValue(raw, sec, 'model') ?? null
    fields.baseUrl = getTomlValue(raw, sec, 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, sec, 'api_key') ?? null
  } else if (
    agentId === 'vscode-chat' ||
    agentId === 'vscode-insiders' ||
    agentId === 'vscodium-chat'
  ) {
    const arr = raw.trim() ? JSON.parse(raw) : []
    const group = Array.isArray(arr) ? arr.find((g) => g && g.name === 'IHUI') : null
    const first = group && Array.isArray(group.models) ? group.models.find((m) => m && m.id) : null
    fields.model = first?.id ?? null
    fields.baseUrl =
      typeof first?.url === 'string' ? first.url.replace(/\/chat\/completions\/?$/, '') : null
    fields.apiKey = typeof group?.apiKey === 'string' && group.apiKey ? group.apiKey : null
    fields.fast = Boolean(
      first?.requestHeaders &&
      Object.keys(first.requestHeaders).some(
        (k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase(),
      ),
    )
  } else if (agentId === 'mistral-vibe') {
    const parsed = parseMistralBlocks(raw)
    fields.model = parsed.model ?? null
    fields.baseUrl = parsed.baseUrl ?? null
    fields.apiKey = null
  } else if (agentId === 'pi' || agentId === 'pencil') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : {}
    fields.baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl : null
    fields.apiKey =
      typeof entry.apiKey === 'string' &&
      !entry.apiKey.startsWith('$') &&
      !entry.apiKey.startsWith('!')
        ? entry.apiKey
        : null
    const first = Array.isArray(entry.models)
      ? entry.models.find((m) => m && typeof m.id === 'string')
      : null
    fields.model = first ? first.id : null
    fields.fast = Boolean(
      entry.headers &&
      Object.keys(entry.headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()),
    )
  } else if (PI_FAMILY_AGENT_IDS.has(agentId)) {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const modelsObj = obj.models && typeof obj.models === 'object' ? obj.models : {}
    const entry =
      modelsObj?.providers?.ihui && typeof modelsObj.providers.ihui === 'object'
        ? modelsObj.providers.ihui
        : {}
    fields.baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl : null
    fields.apiKey =
      typeof entry.apiKey === 'string' &&
      !entry.apiKey.startsWith('$') &&
      !entry.apiKey.startsWith('!')
        ? entry.apiKey
        : null
    const headers = entry.headers
    fields.fast = Boolean(
      headers &&
      typeof headers === 'object' &&
      Object.keys(headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()),
    )
    const first = Array.isArray(entry.models)
      ? entry.models.find((m) => m && typeof m.id === 'string')
      : null
    if (agentId === 'stepcode') {
      const def = getTomlValue(obj.settingsToml || '', '', 'defaultModel') ?? null
      fields.model = def || (first ? first.id : null)
    } else {
      const s = obj.settings && typeof obj.settings === 'object' ? obj.settings : {}
      fields.model = typeof s.defaultModel === 'string' ? s.defaultModel : first ? first.id : null
    }
  } else if (agentId === 'openclaw') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.models?.providers?.ihui && typeof obj.models.providers.ihui === 'object'
        ? obj.models.providers.ihui
        : {}
    fields.baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl : null
    fields.apiKey = typeof entry.apiKey === 'string' ? entry.apiKey : null
    const primary = obj?.agents?.defaults?.model?.primary
    if (typeof primary === 'string' && primary.startsWith('ihui/'))
      fields.model = primary.slice('ihui/'.length)
    else {
      const first = Array.isArray(entry.models)
        ? entry.models.find((m) => m && typeof m.id === 'string')
        : null
      fields.model = first ? first.id : null
    }
    const headers = entry.headers
    fields.fast = Boolean(
      headers &&
      typeof headers === 'object' &&
      Object.keys(headers).some((k) => k.toLowerCase() === FAST_HEADER_NAME.toLowerCase()),
    )
  } else if (agentId === 'cursor-cli') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    fields.model = typeof obj.model === 'string' ? obj.model : null
  } else if (agentId === 'mothx') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : {}
    fields.baseUrl = typeof entry.baseURL === 'string' ? entry.baseURL : null
    fields.apiKey = typeof entry.apiKey === 'string' ? entry.apiKey : null
    fields.model =
      obj.defaultProvider === 'ihui' && typeof obj.defaultModel === 'string'
        ? obj.defaultModel
        : null
    if (!fields.model && entry.models && typeof entry.models === 'object') {
      fields.model = Object.keys(entry.models)[0] ?? null
    }
  } else if (agentId === 'penguin-harness') {
    fields.model = getTomlValue(raw, '', 'default_model') ?? null
    fields.baseUrl = getTomlValue(raw, 'providers.ihui', 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, 'providers.ihui', 'api_key') ?? null
  } else if (agentId === 'jcode') {
    const prov = getTomlValue(raw, 'provider', 'default_provider')
    fields.model =
      (prov === 'ihui' || !prov ? getTomlValue(raw, 'provider', 'default_model') : null) ?? null
    fields.baseUrl = getTomlValue(raw, 'providers.ihui', 'base_url') ?? null
    fields.apiKey = getTomlValue(raw, 'providers.ihui', 'api_key') ?? null
  } else if (agentId === 'bub') {
    const m = getYamlScalar(raw, 'model')
    fields.model = typeof m === 'string' && m.startsWith('ihui:') ? m.slice('ihui:'.length) : null
    fields.baseUrl = getYamlPathScalar(raw, ['providers', 'ihui', 'api_base'])
    fields.apiKey = getYamlPathScalar(raw, ['providers', 'ihui', 'api_key'])
  } else if (agentId === 'oi') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const sel = typeof obj.model === 'string' ? obj.model : ''
    fields.model = sel.startsWith('ihui/') ? sel.slice('ihui/'.length) : null
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : {}
    fields.baseUrl = typeof entry.base_url === 'string' ? entry.base_url : null
    fields.apiKey = null
  } else if (agentId === 'fx') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : {}
    fields.baseUrl = typeof entry.base_url === 'string' ? entry.base_url : null
    const sel = typeof obj?.models?.ihui === 'string' ? obj.models.ihui : null
    fields.model = obj.provider === 'ihui' ? sel : null
    fields.apiKey = null
  } else if (agentId === 'omp') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const configText = typeof obj.config === 'string' ? obj.config : ''
    const modelsText = typeof obj.models === 'string' ? obj.models : ''
    const role = getYamlMappingScalar(configText, 'modelRoles', 'default')
    fields.model =
      typeof role === 'string' && role.startsWith('ihui/') ? role.slice('ihui/'.length) : null
    fields.baseUrl = getYamlPathScalar(modelsText, ['providers', 'ihui', 'baseUrl'])
    fields.apiKey = getYamlPathScalar(modelsText, ['providers', 'ihui', 'apiKey'])
    fields.fast = modelsText.includes(FAST_HEADER_NAME)
  } else if (agentId === 'nanobot') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj?.providers?.ihui && typeof obj.providers.ihui === 'object' ? obj.providers.ihui : {}
    fields.baseUrl = typeof entry.apiBase === 'string' ? entry.apiBase : null
    fields.apiKey = typeof entry.apiKey === 'string' ? entry.apiKey : null
    const m = obj?.agents?.defaults?.model
    fields.model = typeof m === 'string' && m.startsWith('ihui/') ? m.slice('ihui/'.length) : null
  } else if (agentId === 'paimon') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const sel = typeof obj.model === 'string' ? obj.model : ''
    fields.model = sel.startsWith('litellm:') ? sel.slice('litellm:'.length) : null
    const entry =
      obj?.providers?.litellm && typeof obj.providers.litellm === 'object'
        ? obj.providers.litellm
        : {}
    fields.baseUrl = typeof entry.api_base === 'string' ? entry.api_base : null
    fields.apiKey = typeof entry.api_key === 'string' ? entry.api_key : null
  } else if (agentId === 'empryo') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const sel = typeof obj.defaultModel === 'string' ? obj.defaultModel : ''
    fields.model = sel.startsWith('ihui/') ? sel.slice('ihui/'.length) : null
    const list = Array.isArray(obj.providers) ? obj.providers : []
    const entry = list.find((p) => p && typeof p === 'object' && p.id === 'ihui') ?? {}
    fields.baseUrl = typeof entry.baseURL === 'string' ? entry.baseURL : null
    fields.apiKey = null
  } else if (agentId === 'zoo-code') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry = obj?.import?.providerProfiles?.apiConfigs?.ihui
    if (entry && typeof entry === 'object') {
      fields.model = typeof entry.openAiModelId === 'string' ? entry.openAiModelId : null
      fields.baseUrl = typeof entry.openAiBaseUrl === 'string' ? entry.openAiBaseUrl : null
      fields.apiKey = typeof entry.openAiApiKey === 'string' ? entry.openAiApiKey : null
    }
  } else if (agentId === 'muse') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    fields.model = typeof obj.model === 'string' && obj.model ? obj.model : null
    fields.baseUrl =
      typeof obj?.endpoint_transport?.base_url === 'string' ? obj.endpoint_transport.base_url : null
    fields.apiKey = null
  } else if (agentId === 'ante') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const settings = obj?.settings && typeof obj.settings === 'object' ? obj.settings : {}
    if (settings.provider === 'ihui' && typeof settings.model === 'string')
      fields.model = settings.model
    fields.baseUrl =
      typeof obj?.catalog?.providers?.ihui?.base_url === 'string'
        ? obj.catalog.providers.ihui.base_url
        : null
    fields.apiKey = null
  } else if (agentId === 'atomcode') {
    const sel = String(
      getTomlValue(raw, '', 'default_model') || getTomlValue(raw, '', 'default_provider') || '',
    )
    fields.model = sel.startsWith('ihui/') ? sel.slice('ihui/'.length) : null
    const acctBase = getTomlValue(raw, 'provider_accounts.ihui', 'base_url')
    fields.baseUrl = typeof acctBase === 'string' ? acctBase : null
    const acctKey = getTomlValue(raw, 'provider_accounts.ihui', 'api_key')
    fields.apiKey = typeof acctKey === 'string' ? acctKey : null
  } else if (agentId === 'craft-agents') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    if (obj.defaultLlmConnection === 'ihui') {
      const conn = (Array.isArray(obj.llmConnections) ? obj.llmConnections : []).find(
        (c) => c && typeof c === 'object' && c.slug === 'ihui' && c.providerType === 'pi_compat',
      )
      if (conn) {
        fields.model = typeof conn.defaultModel === 'string' ? conn.defaultModel : null
        fields.baseUrl = typeof conn.baseUrl === 'string' ? conn.baseUrl : null
      }
    }
    fields.apiKey = null
  } else if (agentId === 'openbot') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry = (Array.isArray(obj.providers) ? obj.providers : []).find(
      (p) => p && typeof p === 'object' && p.id === 'ihui',
    )
    if (entry) {
      fields.model = typeof entry.models?.[0]?.id === 'string' ? entry.models[0].id : null
      fields.baseUrl = typeof entry.baseUrl === 'string' ? entry.baseUrl : null
    }
    fields.apiKey = null
  } else if (agentId === 'morph') {
    const model = getYamlPathScalar(raw, ['llm', 'model'])
    const prov = getYamlMappingScalar(raw, 'llm', 'inference_provider')
    fields.model = prov === 'openai_response_compatible' && typeof model === 'string' ? model : null
    const ep = getYamlPathScalar(raw, ['llm', 'endpoint'])
    fields.baseUrl = typeof ep === 'string' ? ep : null
    const k = getYamlPathScalar(raw, ['llm', 'api_key'])
    fields.apiKey = typeof k === 'string' ? k : null
  } else if (agentId === 'openpencil') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry = (Array.isArray(obj.builtin_agents) ? obj.builtin_agents : []).find(
      (a) => a && typeof a === 'object' && a.id === 'ihui',
    )
    if (entry) {
      fields.model = typeof entry.model === 'string' ? entry.model : null
      fields.baseUrl = typeof entry.base_url === 'string' ? entry.base_url : null
      fields.apiKey = typeof entry.api_key === 'string' ? entry.api_key : null
    }
  } else if (agentId === 'astrbot') {
    let text = raw
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
    const obj = text.trim() ? JSON.parse(text) : {}
    const runnerId =
      obj?.agent_runner?.config?.model?.provider_id ?? obj?.provider_settings?.default_provider_id
    if (typeof runnerId === 'string' && runnerId.startsWith('ihui/'))
      fields.model = runnerId.slice('ihui/'.length)
    const src = (Array.isArray(obj.provider_sources) ? obj.provider_sources : []).find(
      (s) => s && typeof s === 'object' && s.id === 'ihui',
    )
    if (src) {
      fields.baseUrl = typeof src.api_base === 'string' ? src.api_base : null
      fields.apiKey = Array.isArray(src.key) && typeof src.key[0] === 'string' ? src.key[0] : null
    }
  } else if (agentId === 'snow') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const cfg = obj?.snowcfg && typeof obj.snowcfg === 'object' ? obj.snowcfg : {}
    fields.model = typeof cfg.advancedModel === 'string' ? cfg.advancedModel : null
    fields.baseUrl = typeof cfg.baseUrl === 'string' ? cfg.baseUrl : null
    fields.apiKey = typeof cfg.apiKey === 'string' ? cfg.apiKey : null
  } else if (agentId === 'grok-app') {
    const sel = getTomlValue(raw, 'model.ihui', 'model')
    fields.model = typeof sel === 'string' ? sel : null
    const b = getTomlValue(raw, 'model.ihui', 'base_url')
    fields.baseUrl = typeof b === 'string' ? b : null
    const k = getTomlValue(raw, 'model.ihui', 'api_key')
    fields.apiKey = typeof k === 'string' ? k : null
  } else if (agentId === 'miniq') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const p = obj?.provider && typeof obj.provider === 'object' ? obj.provider : {}
    fields.model = typeof p.model === 'string' ? p.model : null
    fields.baseUrl = typeof p.baseUrl === 'string' ? p.baseUrl : null
    fields.apiKey = typeof p.apiKey === 'string' ? p.apiKey : null
  } else if (agentId === 'cc-haha') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const list = Array.isArray(obj?.providers) ? obj.providers : []
    const active =
      list.find((p) => p && p.id === obj.activeId) || list.find((p) => p && p.id === 'ihui') || null
    fields.model =
      active && typeof active.models?.main === 'string'
        ? active.models.main.replace(/\[1m\]$/, '')
        : null
    fields.baseUrl = active && typeof active.baseUrl === 'string' ? active.baseUrl : null
    fields.apiKey = active && typeof active.apiKey === 'string' ? active.apiKey : null
  } else if (agentId === 'copilot-jetbrains') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const models =
      obj['ihui-models-config'] &&
      typeof obj['ihui-models-config'] === 'object' &&
      !Array.isArray(obj['ihui-models-config'])
        ? obj['ihui-models-config']
        : {}
    const first = Object.keys(models)[0] || null
    fields.model = first
    const entry = first && models[first] && typeof models[first] === 'object' ? models[first] : null
    if (entry && typeof entry.deploymentUrl === 'string')
      fields.baseUrl = entry.deploymentUrl.replace(/\/v1\/chat\/completions$/, '')
    const k = obj['ihui-api-key']
    fields.apiKey = typeof k === 'string' ? k : null
  } else if (agentId === 'reasonix') {
    const box = raw.trim() ? JSON.parse(raw) : {}
    const parsed = parseReasonixConfig(typeof box.config === 'string' ? box.config : '')
    fields.model = parsed.model
    fields.baseUrl = parsed.baseUrl ? parsed.baseUrl.replace(/\/v1$/, '') : null
    const k = parseEnvFile(typeof box.env === 'string' ? box.env : '').get('IHUI_REASONIX_API_KEY')
    fields.apiKey = k ?? null
  } else if (agentId === 'tuanjie-cowork') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const prov = Array.isArray(obj.customModelProviders)
      ? obj.customModelProviders.find((p) => p && p.id === 'ihui')
      : null
    const mod = Array.isArray(obj.customModels)
      ? obj.customModels.find((m) => m && (m.providerId === 'ihui' || m.id === 'ihui'))
      : null
    fields.model = mod && typeof mod.model === 'string' ? mod.model : null
    fields.baseUrl =
      prov && typeof prov.baseUrl === 'string' ? prov.baseUrl.replace(/\/v1$/, '') : null
    fields.apiKey = prov && typeof prov.apiKey === 'string' ? prov.apiKey : null
  } else if (agentId === 'nextai-translator') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    fields.model =
      obj.apiModel === '__custom__' && obj.customModelName
        ? String(obj.customModelName)
        : typeof obj.apiModel === 'string'
          ? obj.apiModel
          : null
    const u = typeof obj.apiURL === 'string' ? obj.apiURL : ''
    const p = typeof obj.apiURLPath === 'string' ? obj.apiURLPath : ''
    fields.baseUrl = u
      ? `${u}${p}`.replace(/\/v1\/chat\/completions$/, '').replace(/\/v1$/, '')
      : null
    fields.apiKey = typeof obj.apiKeys === 'string' ? obj.apiKeys : null
  } else if (agentId === 'juggler') {
    Object.assign(fields, parseJugglerFields(raw))
  } else if (agentId === 'open-code-review') {
    const obj = raw.trim() ? JSON.parse(raw) : {}
    const entry =
      obj.custom_providers &&
      obj.custom_providers.ihui &&
      typeof obj.custom_providers.ihui === 'object'
        ? obj.custom_providers.ihui
        : {}
    fields.model =
      obj.provider === 'ihui'
        ? typeof entry.model === 'string'
          ? entry.model
          : typeof obj.model === 'string'
            ? obj.model
            : null
        : null
    fields.baseUrl = typeof entry.url === 'string' ? entry.url.replace(/\/v1$/, '') : null
    fields.apiKey = typeof entry.api_key === 'string' ? entry.api_key : null
  } else if (agentId === 'qwenpaw') {
    Object.assign(fields, parseQwenPawFields(raw))
  } else if (agentId === 'raycast') {
    const parsed = parseRaycastFields(raw)
    fields.model = parsed.isOurs ? parsed.model : null
    fields.baseUrl = parsed.isOurs ? parsed.baseUrl : null
    fields.apiKey = parsed.isOurs ? parsed.apiKey : null
  } else if (agentId === 'openhanako') {
    Object.assign(fields, parseHanakoFields(raw))
  } else if (agentId === 'liveagent') {
    Object.assign(fields, parseLiveAgentFields(raw))
  } else if (agentId === 'deeptutor') {
    Object.assign(fields, parseDeepTutorFields(raw))
  } else if (agentId === 't3-code') {
    Object.assign(fields, parseT3CodeFields(raw))
  } else if (agentId === 'openmausbot') {
    Object.assign(fields, parseOpenMausBotFields(raw))
  } else if (agentId === 'air' || agentId === 'air-ide') {
    Object.assign(fields, parseAirFields(raw))
  } else if (agentId === 'cline-cli') {
    Object.assign(fields, parseClineCliFields(raw))
  } else if (agentId === 'paseo') {
    Object.assign(fields, parsePaseoFields(raw))
  } else if (agentId === 'kiro-crew') {
    Object.assign(fields, parseKiroCrewFields(raw))
  } else if (agentId === 'openchamber') {
    Object.assign(fields, parseOpenChamberFields(raw))
  } else if (agentId === 'agy') {
    Object.assign(fields, parseAgyFields(raw))
  } else if (agentId === 'infinitary') {
    Object.assign(fields, parseInfinitaryFields(raw))
  } else if (agentId === 'devin') {
    Object.assign(fields, parseDevinFields(raw))
  } else {
    const map = parseEnvFile(raw)
    fields.baseUrl = map.get('GOOGLE_GEMINI_BASE_URL') ?? null
    fields.model = map.get('GEMINI_MODEL') ?? null
    fields.apiKey = map.get('GEMINI_API_KEY') ?? null
  }
  return fields
}

function emptyState(agentId, path, exists) {
  return {
    agent: agentId,
    label: AGENT_LABELS[agentId] ?? agentId,
    path,
    exists,
    baseUrl: null,
    model: null,
    apiKeyMasked: null,
    fast: false,
    tiers: emptyTiers(),
    error: null,
  }
}

function stateFromFields(fields, base) {
  return {
    ...base,
    exists: true,
    error: null,
    baseUrl: fields.baseUrl,
    model: fields.model,
    apiKeyMasked: maskSecret(fields.apiKey),
    fast: fields.fast,
    tiers: fields.tiers,
  }
}

/** 读某 Agent 的当前配置(凭据只回掩码)。 */
export function readAgentState(agentId, { home, env = process.env } = {}) {
  const path = resolveConfigPath(agentId, { home, env })
  const effectiveHome = home || resolveAgentHome(env)
  if (LAUNCH_ONLY_AGENT_IDS.has(agentId)) return emptyState(agentId, path, false)
  if (DEEPLINK_AGENT_IDS.has(agentId)) return emptyState(agentId, path, false)
  if (agentId === 'popagent') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readPopAgentFields(env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'tinycast') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readTinycastFields(env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'shelley') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readShelleyFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'aside') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readAsideFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'dsh-desktop' || agentId === 'dsbot') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readDshModernFields(effectiveHome, env, agentId)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'avibe') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readAvibeFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'kun') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readKunFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'nowledgemem') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readNowledgeMemFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'alma') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readAlmaFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'claude-desktop') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readClaudeDesktopFields(effectiveHome, env)
      return fields ? stateFromFields(fields, emptyState(agentId, path, true)) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'pi-desktop') {
    const exists = existsSync(path)
    const state = emptyState(agentId, path, exists)
    if (!exists) return state
    try {
      const fields = readPiDesktopFields(effectiveHome, env)
      return fields ? stateFromFields(fields, state) : state
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'obsidian') {
    const state = emptyState(agentId, path, false)
    try {
      const fields = readObsidianFields(effectiveHome, env)
      if (!fields) return state
      return stateFromFields(fields, emptyState(agentId, path, true))
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'newmax') {
    const exists = existsSync(path)
    const state = emptyState(agentId, path, exists)
    if (!exists) return state
    try {
      const fields = readNewMaxFields(path)
      if (!fields) {
        state.error = 'NewMax 配置缺少 app 行'
        return state
      }
      return stateFromFields(fields, state)
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'orca') {
    const codexState = readAgentState('codex', { home, env })
    return { ...codexState, agent: 'orca', label: AGENT_LABELS.orca, path }
  }
  if (agentId === 'wox') {
    const exists = existsSync(path)
    const state = emptyState(agentId, path, exists)
    if (!exists) return state
    try {
      const fields = readWoxFields(path)
      if (!fields) {
        state.error = 'Wox 配置缺少 AIProviders 行'
        return state
      }
      return stateFromFields(fields, state)
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (agentId === 'copilot-app') {
    const exists = existsSync(path)
    const state = emptyState(agentId, path, exists)
    if (!exists) return state
    try {
      const fields = readCopilotAppFields(path)
      if (!fields) {
        state.error = 'GitHub Copilot App 配置缺少 magpie provider 行'
        return state
      }
      return stateFromFields(fields, state)
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  if (
    agentId === 'cline' ||
    agentId === 'copilot-cli' ||
    agentId === 'omp' ||
    agentId === 'zoo-code' ||
    agentId === 'ante' ||
    agentId === 'reasonix' ||
    agentId === 'juggler' ||
    agentId === 'qwenpaw' ||
    agentId === 'openhanako' ||
    agentId === 'air' ||
    agentId === 'air-ide' ||
    agentId === 'cline-cli' ||
    agentId === 'openchamber' ||
    PI_FAMILY_AGENT_IDS.has(agentId)
  ) {
    const raw =
      agentId === 'cline'
        ? readClineCombinedRaw(effectiveHome, env)
        : agentId === 'copilot-cli'
          ? readCopilotCombinedRaw(effectiveHome, env)
          : agentId === 'omp'
            ? readOmpCombinedRaw(effectiveHome, env)
            : agentId === 'zoo-code'
              ? readZooCodeCombinedRaw(effectiveHome, env)
              : agentId === 'ante'
                ? readAnteCombinedRaw(effectiveHome, env)
                : agentId === 'reasonix'
                  ? readReasonixCombinedRaw(effectiveHome, env)
                  : agentId === 'juggler'
                    ? readJugglerCombinedRaw(effectiveHome, env)
                    : agentId === 'qwenpaw'
                      ? readQwenPawCombinedRaw(effectiveHome, env)
                      : agentId === 'openhanako'
                        ? readHanakoCombinedRaw(effectiveHome, env)
                        : agentId === 'air' || agentId === 'air-ide'
                          ? readAirCombinedRaw(agentId, effectiveHome, env)
                          : agentId === 'cline-cli'
                            ? readClineCliCombinedRaw(effectiveHome, env)
                            : agentId === 'openchamber'
                              ? readOpenChamberCombinedRaw(effectiveHome, env)
                              : readPiFamilyCombinedRaw(agentId, effectiveHome, env)
    if (!raw) return emptyState(agentId, path, false)
    try {
      return stateFromFields(parseAgentFields(agentId, raw), emptyState(agentId, path, true))
    } catch (e) {
      const state = emptyState(agentId, path, true)
      state.error = e instanceof Error ? e.message : String(e)
      return state
    }
  }
  const exists = existsSync(path)
  const state = emptyState(agentId, path, exists)
  if (!exists) return state
  try {
    return stateFromFields(parseAgentFields(agentId, readFileSync(path, 'utf8')), state)
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e)
    return state
  }
}

/** 读某 Agent 配置的原始字段(含未脱敏 Key,仅供 import 写入 Profile 内部使用,禁止直接输出)。 */
export function readAgentRawConfig(agentId, { home, env = process.env } = {}) {
  const path = resolveConfigPath(agentId, { home, env })
  const effectiveHome = home || resolveAgentHome(env)
  const blank = {
    baseUrl: null,
    apiKey: null,
    model: null,
    fast: false,
    tiers: emptyTiers(),
    error: null,
  }
  if (LAUNCH_ONLY_AGENT_IDS.has(agentId)) return { agent: agentId, exists: false, path, ...blank }
  if (DEEPLINK_AGENT_IDS.has(agentId)) return { agent: agentId, exists: false, path, ...blank }
  if (agentId === 'popagent') {
    try {
      const fields = readPopAgentFields(env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'tinycast') {
    try {
      const fields = readTinycastFields(env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'shelley') {
    try {
      const fields = readShelleyFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'aside') {
    try {
      const fields = readAsideFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'dsh-desktop' || agentId === 'dsbot') {
    try {
      const fields = readDshModernFields(effectiveHome, env, agentId)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'avibe') {
    try {
      const fields = readAvibeFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'kun') {
    try {
      const fields = readKunFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'nowledgemem') {
    try {
      const fields = readNowledgeMemFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'alma') {
    try {
      const fields = readAlmaFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'claude-desktop') {
    try {
      const fields = readClaudeDesktopFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'pi-desktop') {
    try {
      const fields = readPiDesktopFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: existsSync(path),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: existsSync(path),
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'obsidian') {
    try {
      const fields = readObsidianFields(effectiveHome, env)
      return {
        agent: agentId,
        exists: Boolean(fields),
        path,
        ...blank,
        ...(fields || {}),
        error: null,
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: false,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'newmax') {
    if (!existsSync(path)) return { agent: agentId, exists: false, path, ...blank }
    try {
      const fields = readNewMaxFields(path)
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        ...(fields || {}),
        error: fields ? null : 'NewMax 配置缺少 app 行',
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'orca') {
    const codexRaw = readAgentRawConfig('codex', { home, env })
    return { ...codexRaw, agent: 'orca', path }
  }
  if (agentId === 'wox') {
    if (!existsSync(path)) return { agent: agentId, exists: false, path, ...blank }
    try {
      const fields = readWoxFields(path)
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        ...(fields || {}),
        error: fields ? null : 'Wox 配置缺少 AIProviders 行',
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (agentId === 'copilot-app') {
    if (!existsSync(path)) return { agent: agentId, exists: false, path, ...blank }
    try {
      const fields = readCopilotAppFields(path)
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        ...(fields || {}),
        error: fields ? null : 'GitHub Copilot App 配置缺少 magpie provider 行',
      }
    } catch (e) {
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (
    agentId === 'cline' ||
    agentId === 'copilot-cli' ||
    agentId === 'omp' ||
    agentId === 'zoo-code' ||
    agentId === 'ante' ||
    agentId === 'reasonix' ||
    agentId === 'juggler' ||
    agentId === 'qwenpaw' ||
    agentId === 'openhanako' ||
    agentId === 'air' ||
    agentId === 'air-ide' ||
    agentId === 'cline-cli' ||
    agentId === 'openchamber' ||
    PI_FAMILY_AGENT_IDS.has(agentId)
  ) {
    const raw =
      agentId === 'cline'
        ? readClineCombinedRaw(effectiveHome, env)
        : agentId === 'copilot-cli'
          ? readCopilotCombinedRaw(effectiveHome, env)
          : agentId === 'omp'
            ? readOmpCombinedRaw(effectiveHome, env)
            : agentId === 'zoo-code'
              ? readZooCodeCombinedRaw(effectiveHome, env)
              : agentId === 'ante'
                ? readAnteCombinedRaw(effectiveHome, env)
                : agentId === 'reasonix'
                  ? readReasonixCombinedRaw(effectiveHome, env)
                  : agentId === 'juggler'
                    ? readJugglerCombinedRaw(effectiveHome, env)
                    : agentId === 'qwenpaw'
                      ? readQwenPawCombinedRaw(effectiveHome, env)
                      : agentId === 'openhanako'
                        ? readHanakoCombinedRaw(effectiveHome, env)
                        : agentId === 'air' || agentId === 'air-ide'
                          ? readAirCombinedRaw(agentId, effectiveHome, env)
                          : agentId === 'cline-cli'
                            ? readClineCliCombinedRaw(effectiveHome, env)
                            : agentId === 'openchamber'
                              ? readOpenChamberCombinedRaw(effectiveHome, env)
                              : readPiFamilyCombinedRaw(agentId, effectiveHome, env)
    if (!raw) return { agent: agentId, exists: false, path, ...blank }
    try {
      return { agent: agentId, exists: true, path, ...parseAgentFields(agentId, raw), error: null }
    } catch (e) {
      return {
        agent: agentId,
        exists: true,
        path,
        ...blank,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  if (!existsSync(path)) return { agent: agentId, exists: false, path, ...blank }
  try {
    return {
      agent: agentId,
      exists: true,
      path,
      ...parseAgentFields(agentId, readFileSync(path, 'utf8')),
      error: null,
    }
  } catch (e) {
    return {
      agent: agentId,
      exists: true,
      path,
      ...blank,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

/**
 * 把网关接入参数写进指定 Agent 配置。
 * 返回 { agent, path, changed, dryRun, backupPath, before, after, notes }。
 */
export function applyAgentConfig(agentId, opts = {}) {
  const env = opts.env || process.env
  const home = opts.home || resolveAgentHome(env)
  const journal = { agentId, home, files: new Map() }
  const prevJournal = activeApplyJournal
  activeApplyJournal = journal
  let result
  try {
    result = applyAgentConfigInner(agentId, opts)
  } finally {
    activeApplyJournal = prevJournal
    if (!opts.dryRun && journal.files.size > 0 && isAgentId(agentId)) {
      const data = readApplyJournal(home)
      const prevFiles = Array.isArray(data.agents[agentId]?.files) ? data.agents[agentId].files : []
      const seen = new Set(prevFiles.map((f) => f.path))
      const merged = [...prevFiles]
      for (const file of journal.files.values()) {
        if (!seen.has(file.path)) {
          seen.add(file.path)
          merged.push(file)
        }
      }
      data.agents[agentId] = { updatedAt: new Date().toISOString(), files: merged }
      writeApplyJournal(home, data)
    }
  }
  return result
}

function applyAgentConfigInner(
  agentId,
  { gatewayBaseUrl, apiKey, model, fast, tiers, home, env = process.env, dryRun = false } = {},
) {
  if (!isAgentId(agentId)) throw new Error(`未知的 Agent: ${agentId}`)
  const base = home || resolveAgentHome(env)
  const path = resolveConfigPath(agentId, { home: base, env })
  const opts = { gatewayBaseUrl, apiKey, model, fast, tiers, home: base, env, dryRun }
  if (agentId === 'qwen-code') return applyQwenAgent(opts)
  if (agentId === 'popagent') return applyPopAgent(opts)
  if (agentId === 'tinycast') return applyTinycast(opts)
  if (agentId === 'shelley') return applyShelley(opts)
  if (agentId === 'aside') return applyAside(opts)
  if (agentId === 'dsh-desktop' || agentId === 'dsbot') return applyDshModern(opts, agentId)
  if (agentId === 'avibe') return applyAvibe(opts)
  if (agentId === 'kun') return applyKun(opts)
  if (agentId === 'nowledgemem') return applyNowledgeMem(opts)
  if (agentId === 'alma') return applyAlma(opts)
  if (agentId === 'claude-desktop') return applyClaudeDesktop(opts)
  if (agentId === 'pi-desktop') return applyPiDesktopOpts(opts)
  if (agentId === 'obsidian') return applyObsidian(opts)
  if (agentId === 'cline') {
    const paths = resolveClinePaths({ home: base, env })
    const rawGlobal = readIfExists(paths.globalState)
    const rawSecrets = readIfExists(paths.secrets)
    const nextGlobal = applyClineGlobal(rawGlobal, opts)
    const nextSecrets = applyClineSecrets(rawSecrets, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextGlobal !== rawGlobal || nextSecrets !== rawSecrets
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true) {
      result.notes.push(
        'Cline 的 globalState 配置暂未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    }
    if (!changed) return result
    try {
      const merged = JSON.stringify({
        ...(nextGlobal.trim() ? JSON.parse(nextGlobal) : {}),
        ...(nextSecrets.trim() && JSON.parse(nextSecrets).openAiApiKey
          ? { openAiApiKey: JSON.parse(nextSecrets).openAiApiKey }
          : {}),
      })
      result.after = readAgentStateFromText(agentId, merged, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.globalState))
      result.backupPath = backupFile(paths.globalState, agentId, base)
    atomicWrite(paths.globalState, nextGlobal)
    if (nextSecrets !== rawSecrets || existsSync(paths.secrets)) {
      if (existsSync(paths.secrets)) backupFile(paths.secrets, `${agentId}-secrets`, base)
      atomicWrite(paths.secrets, nextSecrets)
    }
    return result
  }
  if (agentId === 'copilot-cli') {
    const paths = resolveCopilotPaths({ home: base, env })
    const rawProviders = readIfExists(paths.providers)
    const rawSettings = readIfExists(paths.settings)
    const nextProviders = applyCopilotProviders(rawProviders, opts)
    const nextSettings = applyCopilotSettings(rawSettings, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextProviders !== rawProviders || nextSettings !== rawSettings
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true) {
      result.notes.push(
        'Copilot CLI 的 BYOK 不支持自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    }
    if (!changed) return result
    try {
      const merged = JSON.stringify({
        providers: nextProviders.trim() ? (JSON.parse(nextProviders).providers ?? []) : [],
        models: nextProviders.trim() ? (JSON.parse(nextProviders).models ?? []) : [],
        model: nextSettings.trim() ? (JSON.parse(nextSettings).model ?? null) : null,
      })
      result.after = readAgentStateFromText(agentId, merged, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.providers)) result.backupPath = backupFile(paths.providers, agentId, base)
    atomicWrite(paths.providers, nextProviders)
    if (nextSettings !== rawSettings || existsSync(paths.settings)) {
      if (existsSync(paths.settings)) backupFile(paths.settings, `${agentId}-settings`, base)
      atomicWrite(paths.settings, nextSettings)
    }
    return result
  }
  if (PI_FAMILY_AGENT_IDS.has(agentId)) {
    const paths = resolvePiAgentPaths(agentId, { home: base, env })
    const rawSettings = readIfExists(paths.settings)
    const rawModels = readIfExists(paths.models)
    const nextSettings =
      agentId === 'stepcode'
        ? applyStepCodeToml(rawSettings, opts)
        : applyPiSettings(rawSettings, opts)
    const nextModels = applyPi(rawModels, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextSettings !== rawSettings || nextModels !== rawModels
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (!changed) return result
    try {
      const merged = JSON.stringify(
        agentId === 'stepcode'
          ? { settingsToml: nextSettings, models: nextModels.trim() ? JSON.parse(nextModels) : {} }
          : {
              settings: nextSettings.trim() ? JSON.parse(nextSettings) : {},
              models: nextModels.trim() ? JSON.parse(nextModels) : {},
            },
      )
      result.after = readAgentStateFromText(agentId, merged, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.settings)) result.backupPath = backupFile(paths.settings, agentId, base)
    atomicWrite(paths.settings, nextSettings)
    if (nextModels !== rawModels || existsSync(paths.models)) {
      if (existsSync(paths.models)) backupFile(paths.models, `${agentId}-models`, base)
      atomicWrite(paths.models, nextModels)
    }
    return result
  }
  if (agentId === 'omp') {
    const paths = resolveOmpPaths({ home: base, env })
    const rawConfig = readIfExists(paths.config)
    const rawModels = readIfExists(paths.models)
    const nextConfig = applyOmpConfig(rawConfig, opts)
    const nextModels = applyOmpModels(rawModels, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextConfig !== rawConfig || nextModels !== rawModels
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(
        agentId,
        JSON.stringify({ config: nextConfig, models: nextModels }),
        before,
      )
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.config)) result.backupPath = backupFile(paths.config, agentId, base)
    atomicWrite(paths.config, nextConfig)
    if (nextModels !== rawModels || existsSync(paths.models)) {
      if (existsSync(paths.models)) backupFile(paths.models, `${agentId}-models`, base)
      atomicWrite(paths.models, nextModels)
    }
    return result
  }
  if (agentId === 'snow') {
    const paths = resolveSnowPaths(base, env)
    const rawProfile = readIfExists(paths.profile)
    let baseText = ''
    if (!rawProfile.trim()) {
      try {
        const activeObj = readIfExists(paths.activeFile).trim()
          ? JSON.parse(readIfExists(paths.activeFile))
          : {}
        const activeName =
          typeof activeObj.activeProfile === 'string' ? activeObj.activeProfile : ''
        if (activeName && activeName !== 'ihui') {
          const candidate = join(paths.dir, 'profiles', `${activeName}.json`)
          baseText = readIfExists(candidate) || readIfExists(paths.config)
        } else if (!activeName) {
          baseText = readIfExists(paths.config)
        }
      } catch {
        baseText = readIfExists(paths.config)
      }
    }
    const nextProfile = applySnowProfile(rawProfile, baseText, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextProfile !== rawProfile
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'Snow CLI 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    result.notes.push(
      'Snow CLI 已写 profiles/ihui.json 并设为当前配置;Snow App 可在应用内用「Sync Snow CLI API config」同步,运行中请重启 snow',
    )
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(agentId, nextProfile, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.profile))
      result.backupPath = backupFile(paths.profile, `${agentId}-profile`, base)
    atomicWrite(paths.profile, nextProfile)
    atomicWrite(paths.activeFile, `${JSON.stringify({ activeProfile: 'ihui' }, null, 2)}\n`)
    atomicWrite(paths.config, nextProfile)
    return result
  }
  if (agentId === 'openhanako') {
    const paths = resolveHanakoPaths({ home: base, env })
    const rawCatalog = readIfExists(paths.catalog)
    const rawAgent = readIfExists(paths.agentConfig)
    const sealed = rawCatalog.trim().startsWith('HANA-SECRET-')
    const nextCatalog = applyHanakoCatalog(rawCatalog, opts)
    const nextAgent = applyHanakoAgentYaml(rawAgent, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextCatalog !== rawCatalog || nextAgent !== rawAgent
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'OpenHanako 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (sealed) {
      result.changed = false
      result.notes.push(
        'OpenHanako 配置目录已加密(HANA-SECRET),无法直接写 provider;请在 OpenHanako 里配置,或关闭加密后再用本工具',
      )
      return result
    }
    result.notes.push(
      'OpenHanako:已写 provider-catalog.json 的 ihui provider 与主 agent 的 config.yaml models.chat;OpenHanako 启动时读取,开着时请重启',
    )
    if (!changed) return result
    try {
      const box = {
        catalog: nextCatalog.trim() ? JSON.parse(nextCatalog) : null,
        sealed: false,
        agentYaml: nextAgent,
      }
      result.after = readAgentStateFromText(agentId, JSON.stringify(box), before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.catalog)) result.backupPath = backupFile(paths.catalog, agentId, base)
    atomicWrite(paths.catalog, nextCatalog)
    if (nextAgent !== rawAgent) {
      if (existsSync(paths.agentConfig)) backupFile(paths.agentConfig, `${agentId}-agent`, base)
      atomicWrite(paths.agentConfig, nextAgent)
    }
    return result
  }
  if (agentId === 'air' || agentId === 'air-ide') {
    const paths = resolveAirPaths(agentId, { home: base, env })
    const rawAcp = readIfExists(paths.acp)
    const rawOc = readIfExists(paths.opencode)
    const nextOc = applyAirOpencode(rawOc, opts)
    const nextAcp = applyAirAcp(rawAcp, paths.opencode)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextAcp !== rawAcp || nextOc !== rawOc
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        `${AGENT_LABELS[agentId]} 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)`,
      )
    result.notes.push(
      `${AGENT_LABELS[agentId]}:已写 acp.json 的 agent_servers.IHUI 与同目录 ihui-opencode.json(仅启用 IHUI provider);需要本机已装 OpenCode(opencode 在 PATH 中);开着时请重启应用,在代理菜单里选 IHUI`,
    )
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(
        agentId,
        JSON.stringify({
          acp: nextAcp.trim() ? JSON.parse(nextAcp) : {},
          opencode: nextOc.trim() ? JSON.parse(nextOc) : {},
        }),
        before,
      )
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.acp)) result.backupPath = backupFile(paths.acp, agentId, base)
    atomicWrite(paths.acp, nextAcp)
    if (nextOc !== rawOc) {
      if (existsSync(paths.opencode)) backupFile(paths.opencode, `${agentId}-opencode`, base)
      atomicWrite(paths.opencode, nextOc)
    }
    return result
  }
  if (agentId === 'cline-cli') {
    const paths = resolveClineCliPaths({ home: base, env })
    const rawProviders = readIfExists(paths.providers)
    const rawModels = readIfExists(paths.models)
    const hasState = existsSync(paths.state)
    const rawState = hasState ? readIfExists(paths.state) : ''
    const rawSecrets = rawState ? readIfExists(paths.secrets) : ''
    const nextProviders = applyClineCliProviders(rawProviders, opts)
    const nextModels = applyClineCliModels(rawModels, opts)
    const nextState = hasState ? applyClineCliState(rawState, opts) : rawState
    const nextSecrets = hasState ? applyClineCliSecrets(rawSecrets, opts) : rawSecrets
    const before = readAgentState(agentId, { home: base, env })
    const changed =
      nextProviders !== rawProviders ||
      nextModels !== rawModels ||
      nextState !== rawState ||
      nextSecrets !== rawSecrets
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    result.notes.push(
      'Cline (CLI):已写 providers.json 的 openai-compatible 槽与 lastUsedProvider、models.json 的 IHUI 模型表;若存在 globalState.json/secrets.json 也同步为 openai 兼容接入;启动新会话生效',
    )
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(
        agentId,
        JSON.stringify({
          providers: nextProviders.trim() ? JSON.parse(nextProviders) : {},
          models: nextModels.trim() ? JSON.parse(nextModels) : {},
        }),
        before,
      )
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.providers)) result.backupPath = backupFile(paths.providers, agentId, base)
    atomicWrite(paths.providers, nextProviders)
    if (nextModels !== rawModels) {
      if (existsSync(paths.models)) backupFile(paths.models, `${agentId}-models`, base)
      atomicWrite(paths.models, nextModels)
    }
    if (hasState && nextState !== rawState) {
      if (existsSync(paths.state)) backupFile(paths.state, `${agentId}-state`, base)
      atomicWrite(paths.state, nextState)
    }
    if (hasState && nextSecrets !== rawSecrets) {
      if (existsSync(paths.secrets)) backupFile(paths.secrets, `${agentId}-secrets`, base)
      atomicWrite(paths.secrets, nextSecrets)
    }
    return result
  }
  if (agentId === 'wox') {
    const before = readAgentState(agentId, { home: base, env })
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed: false,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'Wox 自身不保存网关请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (!existsSync(path)) {
      result.error = 'Wox 尚未生成配置(wox.db 不存在):先启动一次 Wox 再接入'
      result.notes.push(`Wox:${result.error}`)
      return result
    }
    try {
      const cur = readWoxFields(path)
      const desiredHost = `${stripTrailingSlash(gatewayBaseUrl || '')}/v1`
      if (
        cur &&
        gatewayBaseUrl &&
        cur.baseUrl === desiredHost &&
        (!apiKey || cur.apiKey === apiKey)
      ) {
        result.notes.push('Wox:AIProviders 已指向 IHUI 网关,无需改动')
        return result
      }
      if (!dryRun) {
        result.backupPath = backupFile(path, agentId, base)
        applyWoxDb(path, { gatewayBaseUrl, apiKey })
      }
      result.changed = true
      result.after = dryRun ? before : readAgentState(agentId, { home: base, env })
      result.notes.push(
        'Wox:已更新 wox_settings.AIProviders 中 Name=magpie 的 provider(Host=<网关>/v1、ApiKey);若 Wox 正在运行需重启后生效',
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      result.error = msg
      result.changed = false
      result.after = before
      result.notes.push(`Wox:${msg}`)
    }
    return result
  }
  if (agentId === 'newmax') {
    const before = readAgentState(agentId, { home: base, env })
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed: false,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'NewMax 自身不保存网关请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (!existsSync(path)) {
      result.error = 'NewMax 尚未生成数据库(newmax.db 不存在):先启动一次 NewMax 并退出再接入'
      result.notes.push(`NewMax:${result.error}`)
      return result
    }
    try {
      if (!dryRun) result.backupPath = backupFile(path, agentId, base)
      const { changed } = applyNewMaxDb(path, { gatewayBaseUrl, apiKey, model })
      result.changed = changed
      result.after = dryRun || !changed ? before : readAgentState(agentId, { home: base, env })
      result.notes.push(
        'NewMax:已写入 settings.app 的 providers(id=ihui-gateway,apiFormat=anthropic,baseUrl=<网关根>) 与 providerOrder;NewMax 运行时会把内存设置整行写回,请先完全退出 NewMax 再改,改完重开并在模型选择器选 IHUI 模型',
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      result.error = msg
      result.changed = false
      result.after = before
      result.notes.push(`NewMax:${msg}`)
    }
    return result
  }
  if (LAUNCH_ONLY_AGENT_IDS.has(agentId)) {
    const before = readAgentState(agentId, { home: base, env })
    const command = buildAgentLaunchCommand(agentId, { gatewayBaseUrl, apiKey, model })
    const notes = []
    if (normalizeClaudeTiers(tiers))
      notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      notes.push(
        `${AGENT_LABELS[agentId]} 不支持自定义请求头,fast 档未传入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)`,
      )
    const tips = {
      'claude-science':
        'Claude Science 不写配置文件:用下面的环境变量重启 claude-science 守护进程(若正在运行需先停掉再带环境变量启动)',
      dim: 'Dim 不写配置文件:用下面的环境变量启动 dima(或重启 Dim 守护进程时带上);DIM_MODEL 为模型名',
      'cursor-local':
        'Cursor Private Inference 不改 Cursor 配置:用下面的环境变量启动 cursor-agent(Windows 也可把这些变量写入用户环境变量后重开终端)',
    }
    notes.push(
      command
        ? `${tips[agentId]}:\n${command}`
        : `${AGENT_LABELS[agentId]}:缺少网关地址${agentId === 'dim' ? '、Key 或模型' : '或 Key'},未生成启动命令`,
    )
    return {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed: false,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes,
      launchCommand: command,
    }
  }
  if (DEEPLINK_AGENT_IDS.has(agentId)) {
    const before = emptyState(agentId, path, false)
    const link = buildAgentImportLink(agentId, { gatewayBaseUrl, apiKey })
    const notes = []
    if (normalizeClaudeTiers(tiers))
      notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (link)
      notes.push(
        `${AGENT_LABELS[agentId]} 不写配置文件:请在应用内确认导入链接(含网关地址与 Key):${link}`,
      )
    else
      notes.push(
        `${AGENT_LABELS[agentId]}:${agentId === 'lody' ? '只接受本机回环 HTTP 网关,当前网关地址不符合,未生成导入链接' : '缺少网关地址或 Key,未生成导入链接'}`,
      )
    if (fast === true)
      notes.push(
        `${AGENT_LABELS[agentId]} 不支持自定义请求头,fast 档未传入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)`,
      )
    return {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed: false,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes,
      importLink: link || null,
    }
  }
  if (agentId === 'orca') {
    const before = readAgentState('orca', { home: base, env })
    const codexRes = applyAgentConfig('codex', { ...opts, dryRun, home: base, env })
    const claudeRes = applyAgentConfig('claude-code', { ...opts, dryRun, home: base, env })
    const after = readAgentState('orca', { home: base, env })
    const notes = [
      'Orca 自身不保存 provider,其对话运行用户的 Codex 与 Claude Code CLI:已同时接入这两家配置,新会话生效',
      `[Codex] 配置路径 ${codexRes.path}`,
      `[Claude Code] 配置路径 ${claudeRes.path}`,
    ]
    if (normalizeClaudeTiers(tiers))
      notes.push('Orca 中 Claude Code 分级模型(opus/sonnet/haiku)已按 Claude Code 规则写入')
    for (const r of [codexRes, claudeRes])
      for (const n of r.notes || []) notes.push(`[${r.label}] ${n}`)
    return {
      agent: 'orca',
      label: AGENT_LABELS.orca,
      path,
      changed: Boolean(codexRes.changed || claudeRes.changed),
      dryRun,
      backupPath: codexRes.backupPath || claudeRes.backupPath || null,
      before,
      after: dryRun ? before : after,
      notes,
      error: codexRes.error || claudeRes.error || null,
    }
  }
  if (agentId === 'copilot-app') {
    const before = readAgentState(agentId, { home: base, env })
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed: false,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'GitHub Copilot App 自身不保存网关请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (!existsSync(path)) {
      result.error = 'GitHub Copilot App 尚未生成数据库(data.db 不存在):先启动一次 App 再接入'
      result.notes.push(`GitHub Copilot App:${result.error}`)
      return result
    }
    try {
      if (!dryRun) result.backupPath = backupFile(path, agentId, base)
      const { changed } = applyCopilotAppDb(path, { gatewayBaseUrl, apiKey, model })
      result.changed = changed
      result.after = dryRun || !changed ? before : readAgentState(agentId, { home: base, env })
      result.notes.push(
        'GitHub Copilot App:已写 model_providers(id=magpie) 与 provider_models(id=magpie:<模型>),Authorization 头携带网关 Key;若 App 正开着需重启后模型选择器可见',
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      result.error = msg
      result.changed = false
      result.after = before
      result.notes.push(`GitHub Copilot App:${msg}`)
    }
    return result
  }
  if (agentId === 'openchamber') {
    const paths = resolveOpenChamberPaths({ home: base, env })
    const prefsExists = existsSync(paths.prefs)
    const settingsExists = existsSync(paths.settings)
    const rawPrefs = prefsExists ? readIfExists(paths.prefs) : ''
    const rawSettings = settingsExists ? readIfExists(paths.settings) : ''
    let next = null
    let applyError = null
    try {
      next = applyOpenChamberTexts(rawPrefs, rawSettings, { model, prefsExists, settingsExists })
    } catch (e) {
      applyError = e instanceof Error ? e.message : String(e)
    }
    const before = readAgentState(agentId, { home: base, env })
    const changed = Boolean(next && (next.prefs !== rawPrefs || next.settings !== rawSettings))
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'OpenChamber 自身不保存网关请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (applyError) {
      result.error = applyError
      result.notes.push(`OpenChamber:${applyError}`)
      return result
    }
    result.notes.push(
      'OpenChamber:已写 preferences.json/settings.json 的 defaultModel 为 ihui/<模型>;其 OpenCode 配置需同时运行 opencode 的 apply 指向 IHUI 网关;新会话生效,已开会话保持原模型',
    )
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(
        agentId,
        JSON.stringify({
          prefs: next.prefs.trim() ? JSON.parse(next.prefs) : null,
          settings: next.settings.trim() ? JSON.parse(next.settings) : null,
        }),
        before,
      )
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (prefsExists && next.prefs !== rawPrefs) {
      result.backupPath = backupFile(paths.prefs, agentId, base)
      atomicWrite(paths.prefs, next.prefs)
    }
    if (next.settings !== rawSettings) {
      if (settingsExists) {
        if (!result.backupPath) result.backupPath = backupFile(paths.settings, agentId, base)
        else backupFile(paths.settings, `${agentId}-settings`, base)
      }
      atomicWrite(paths.settings, next.settings)
    }
    return result
  }
  if (agentId === 'qwenpaw') {
    const paths = resolveQwenPawPaths({ home: base, env })
    const rawProvider = readIfExists(paths.provider)
    const rawAgent = readIfExists(paths.agentConfig)
    const nextProvider = applyQwenPawProvider(rawProvider, opts)
    const nextAgent = applyQwenPawAgent(rawAgent, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextProvider !== rawProvider || nextAgent !== rawAgent
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'QwenPaw 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    result.notes.push(
      'QwenPaw:已写 providers/custom/ihui.json 与默认 agent 的 agent.json active_model;首次接入需重启 QwenPaw 使其读到新 provider',
    )
    if (!changed) return result
    try {
      const box = {
        provider: nextProvider.trim() ? JSON.parse(nextProvider) : {},
        agent: nextAgent.trim() ? JSON.parse(nextAgent) : {},
      }
      result.after = readAgentStateFromText(agentId, JSON.stringify(box), before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.provider)) result.backupPath = backupFile(paths.provider, agentId, base)
    atomicWrite(paths.provider, nextProvider)
    if (nextAgent !== rawAgent) {
      if (existsSync(paths.agentConfig)) backupFile(paths.agentConfig, `${agentId}-agent`, base)
      atomicWrite(paths.agentConfig, nextAgent)
    }
    return result
  }
  if (agentId === 'juggler') {
    const paths = resolveJugglerPaths({ home: base, env })
    const rawAccounts = readIfExists(paths.accounts)
    const rawCreds = readIfExists(paths.credentials)
    const nextAccounts = applyJugglerAccounts(rawAccounts, opts)
    const nextCreds = apiKey ? applyJugglerCredentials(rawCreds, { apiKey }) : rawCreds
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextAccounts !== rawAccounts || nextCreds !== rawCreds
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'Juggler 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    result.notes.push(
      'Juggler:已写 accounts.json 的 custom-ihui 账号与 credentials.json 的 custom_ihui_api_key;模型由 Juggler 向网关 /v1/models 自动拉取;若 Juggler 正开着请重启',
    )
    if (!changed) return result
    try {
      const box = {
        accountsFile: nextAccounts.trim() ? JSON.parse(nextAccounts) : {},
        credentials: nextCreds.trim() ? JSON.parse(nextCreds) : {},
      }
      result.after = readAgentStateFromText(agentId, JSON.stringify(box), before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.accounts)) result.backupPath = backupFile(paths.accounts, agentId, base)
    atomicWrite(paths.accounts, nextAccounts)
    if (nextCreds !== rawCreds) {
      if (existsSync(paths.credentials))
        backupFile(paths.credentials, `${agentId}-credentials`, base)
      atomicWrite(paths.credentials, nextCreds)
    }
    return result
  }
  if (agentId === 'reasonix') {
    const paths = resolveReasonixPaths({ home: base, env })
    const rawConfig = readIfExists(paths.config)
    const rawEnv = readIfExists(paths.envFile)
    const nextConfig = applyReasonix(rawConfig, opts)
    const nextEnv = apiKey ? setEnvValue(rawEnv, 'IHUI_REASONIX_API_KEY', apiKey) : rawEnv
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextConfig !== rawConfig || nextEnv !== rawEnv
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'Reasonix Studio 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    result.notes.push(
      'Reasonix Studio:已写 config.toml 的 [[providers]] name="ihui" 与 default_model,Key 写入 .env 的 IHUI_REASONIX_API_KEY;启动新进程后生效',
    )
    if (!changed) return result
    try {
      result.after = readAgentStateFromText(
        agentId,
        JSON.stringify({ config: nextConfig, env: nextEnv }),
        before,
      )
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.config)) result.backupPath = backupFile(paths.config, agentId, base)
    atomicWrite(paths.config, nextConfig)
    if (nextEnv !== rawEnv) {
      if (existsSync(paths.envFile)) backupFile(paths.envFile, `${agentId}-env`, base)
      atomicWrite(paths.envFile, nextEnv)
    }
    return result
  }
  if (agentId === 'ante') {
    const paths = resolveAntePaths(base, env)
    const rawCatalog = readIfExists(paths.catalog)
    const rawSettings = readIfExists(paths.settings)
    const nextCatalog = applyAnteCatalog(rawCatalog, opts)
    const nextSettings = applyAnteSettings(rawSettings, opts)
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextCatalog !== rawCatalog || nextSettings !== rawSettings
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (fast === true)
      result.notes.push(
        'Ante 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    result.notes.push('Ante 每个进程只读一次目录文件:改完需重启 ante 生效')
    if (!changed) return result
    try {
      const merged = JSON.stringify({
        catalog: nextCatalog.trim() ? JSON.parse(nextCatalog) : {},
        settings: nextSettings.trim() ? JSON.parse(nextSettings) : {},
      })
      result.after = readAgentStateFromText(agentId, merged, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.catalog)) result.backupPath = backupFile(paths.catalog, agentId, base)
    atomicWrite(paths.catalog, nextCatalog)
    if (nextSettings !== rawSettings || existsSync(paths.settings)) {
      if (existsSync(paths.settings)) backupFile(paths.settings, `${agentId}-settings`, base)
      if (nextSettings !== rawSettings) atomicWrite(paths.settings, nextSettings)
    }
    return result
  }
  if (agentId === 'zoo-code') {
    const paths = resolveZooCodePaths({ home: base, env })
    const rawSettings = readIfExists(paths.settings)
    const rawImport = readIfExists(paths.importFile)
    const nextImport = applyZooCodeImport(rawImport, opts)
    const needImport = rawImport !== nextImport || Boolean(nextImport.trim())
    let nextSettings = rawSettings
    if (model && nextImport.trim()) {
      if (getJsonPath(nextSettings, ['zoo-code.autoImportSettingsPath']) !== paths.importFile) {
        nextSettings = setJsonPath(
          nextSettings,
          ['zoo-code.autoImportSettingsPath'],
          paths.importFile,
        )
      }
    }
    const before = readAgentState(agentId, { home: base, env })
    const changed = nextSettings !== rawSettings || nextImport !== rawImport
    const result = {
      agent: agentId,
      label: AGENT_LABELS[agentId],
      path,
      changed,
      dryRun,
      backupPath: null,
      before,
      after: before,
      notes: [],
    }
    if (normalizeClaudeTiers(tiers))
      result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (model)
      result.notes.push(
        'Zoo Code 只在扩展启动时导入该配置:应用后在 VS Code 执行 Developer: Reload Window 生效',
      )
    if (fast === true)
      result.notes.push(
        'Zoo Code 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    if (!changed) return result
    try {
      const merged = JSON.stringify({
        settings: nextSettings.trim() ? JSON.parse(nextSettings) : {},
        import: nextImport.trim() ? JSON.parse(nextImport) : null,
      })
      result.after = readAgentStateFromText(agentId, merged, before)
    } catch {
      result.after = before
    }
    if (dryRun) return result
    if (existsSync(paths.settings)) result.backupPath = backupFile(paths.settings, agentId, base)
    if (nextSettings !== rawSettings) atomicWrite(paths.settings, nextSettings)
    if (needImport && nextImport !== rawImport) {
      if (existsSync(paths.importFile)) backupFile(paths.importFile, `${agentId}-import`, base)
      atomicWrite(paths.importFile, nextImport)
    }
    return result
  }
  const raw = readIfExists(path)
  let next
  if (agentId === 'claude-code') next = applyClaude(raw, opts)
  else if (agentId === 'codex') next = applyCodex(raw, opts)
  else if (agentId === 'opencode') next = applyOpencode(raw, opts)
  else if (agentId === 'qwen-code') next = applyQwen(raw, opts)
  else if (agentId === 'kimi-cli') next = applyKimi(raw, opts)
  else if (agentId === 'crush') next = applyCrush(raw, opts)
  else if (agentId === 'aider') next = applyAider(raw, opts)
  else if (agentId === 'zed') next = applyZed(raw, opts)
  else if (agentId === 'goose') next = applyGoose(raw, opts)
  else if (agentId === 'hermes') next = applyHermes(raw, opts)
  else if (agentId === 'zcode') next = applyZcode(raw, opts)
  else if (agentId === 'kimi-code') next = applyKimiCode(raw, opts)
  else if (agentId === 'codebuddy' || agentId === 'workbuddy' || agentId === 'workbuddy-ai')
    next = applyModelsJson(raw, opts)
  else if (agentId === 'antigravity-cli') next = applyAntigravity(raw, opts)
  else if (agentId === 'command-code') next = applyCommandCode(raw, opts)
  else if (agentId === 'droid') next = applyDroid(raw, opts)
  else if (agentId === 'pi' || agentId === 'pencil') next = applyPi(raw, opts)
  else if (agentId === 'paseo') next = applyPaseo(raw, opts)
  else if (agentId === 'kiro-crew') next = applyKiroCrew(raw, opts)
  else if (agentId === 'minimax-code') next = applyMinimax(raw, opts)
  else if (agentId === 'deepseek-harness') next = applyDeepseekHarness(raw, opts)
  else if (agentId === 'qoder' || agentId === 'qoder-cn') next = applyQoder(raw, opts)
  else if (agentId === 'continue') next = applyContinue(raw, opts)
  else if (agentId === 'grok-build') next = applyGrokBuild(raw, opts)
  else if (
    agentId === 'vscode-chat' ||
    agentId === 'vscode-insiders' ||
    agentId === 'vscodium-chat'
  ) {
    next = applyVsCodeChatModels(raw, opts)
  } else if (agentId === 'mistral-vibe') next = applyMistralVibe(raw, opts)
  else if (agentId === 'openclaw') next = applyOpenclaw(raw, opts)
  else if (agentId === 'mimocode' || agentId === 'deveco') next = applyOpencode(raw, opts)
  else if (agentId === 'cursor-cli') next = applyCursorCli(raw, opts)
  else if (agentId === 'mothx') next = applyMothx(raw, opts)
  else if (agentId === 'penguin-harness') next = applyPenguinHarness(raw, opts)
  else if (agentId === 'jcode') next = applyJcode(raw, opts)
  else if (agentId === 'kigi') next = applyGrokBuild(raw, opts)
  else if (agentId === 'bub') next = applyBub(raw, opts)
  else if (agentId === 'oi') next = applyOi(raw, opts)
  else if (agentId === 'fx') next = applyFx(raw, opts)
  else if (agentId === 'nanobot') next = applyNanobot(raw, opts)
  else if (agentId === 'paimon') next = applyPaimon(raw, opts)
  else if (agentId === 'empryo') next = applyEmpryo(raw, opts)
  else if (agentId === 'muse') next = applyMuse(raw, opts)
  else if (agentId === 'atomcode') next = applyAtomCode(raw, opts)
  else if (agentId === 'craft-agents') next = applyCraftAgents(raw, opts)
  else if (agentId === 'openbot') next = applyOpenBot(raw, opts)
  else if (agentId === 'morph') next = applyMorph(raw, opts)
  else if (agentId === 'openpencil') next = applyOpenPencil(raw, opts)
  else if (agentId === 'astrbot') next = applyAstrBot(raw, opts)
  else if (agentId === 'grok-app') next = applyGrokApp(raw, opts)
  else if (agentId === 'miniq') next = applyMiniq(raw, opts)
  else if (agentId === 'cc-haha') next = applyCcHaha(raw, opts)
  else if (agentId === 'copilot-jetbrains') next = applyCopilotJetBrains(raw, opts)
  else if (agentId === 'tuanjie-cowork') next = applyTuanjieCowork(raw, opts)
  else if (agentId === 'nextai-translator') next = applyNextAITranslator(raw, opts)
  else if (agentId === 'open-code-review') next = applyOpenCodeReview(raw, opts)
  else if (agentId === 'raycast') next = applyRaycast(raw, opts)
  else if (agentId === 'liveagent') next = applyLiveAgent(raw, opts)
  else if (agentId === 'deeptutor') next = applyDeepTutor(raw, opts)
  else if (agentId === 't3-code') next = applyT3Code(raw, opts)
  else if (agentId === 'openmausbot') next = applyOpenMausBot(raw, opts)
  else if (agentId === 'agy') next = applyAgy(raw, opts)
  else if (agentId === 'infinitary') next = applyInfinitary(raw, opts)
  else if (agentId === 'devin') next = applyDevin(raw, opts)
  else next = applyGemini(raw, opts)

  const before = readAgentState(agentId, { home: base, env })
  const changed = next !== raw
  const result = {
    agent: agentId,
    label: AGENT_LABELS[agentId],
    path,
    changed,
    dryRun,
    backupPath: null,
    before,
    after: before,
    notes: [],
  }
  if (agentId !== 'claude-code' && normalizeClaudeTiers(tiers)) {
    result.notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
  }
  if (agentId === 'gemini-cli' && fast === true) {
    result.notes.push(
      'Gemini CLI 的 .env 无自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'qwen-code' && fast === true) {
    result.notes.push(
      'Qwen Code 的 .env 无自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'kimi-cli' && fast === true) {
    result.notes.push(
      'Kimi CLI 的 custom_headers 暂未写入,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if ((agentId === 'opencode' || agentId === 'mimocode' || agentId === 'deveco') && fast === true) {
    result.notes.push(
      '该 OpenCode 系 Agent 的 JSON 配置没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'aider' && fast === true) {
    result.notes.push(
      'Aider 的 .aider.conf.yml 没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'zed' && fast === true) {
    result.notes.push(
      'Zed 的 openai_compatible 配置暂未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'zed' && apiKey) {
    result.notes.push(
      'Zed 不把 API Key 写进 settings.json:请在 Agent 设置(存系统钥匙串)或环境变量 IHUI_API_KEY 提供',
    )
  }
  if (agentId === 'goose' && apiKey) {
    result.notes.push(
      'Goose 部分版本会忽略 config.yaml 里的 OPENAI_API_KEY(改用系统钥匙串或环境变量);若启动提示缺 Key,请设置环境变量 OPENAI_API_KEY',
    )
  }
  if (agentId === 'hermes' && fast === true) {
    result.notes.push(
      'Hermes Agent 的 config.yaml 没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'zcode' && fast === true) {
    result.notes.push(
      'ZCode 的 provider_config.json 暂未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (
    (agentId === 'kimi-code' ||
      agentId === 'codebuddy' ||
      agentId === 'workbuddy' ||
      agentId === 'workbuddy-ai' ||
      agentId === 'droid' ||
      agentId === 'minimax-code' ||
      agentId === 'deepseek-harness') &&
    fast === true
  ) {
    result.notes.push(
      '该 Agent 的配置文件没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'antigravity-cli') {
    if (gatewayBaseUrl || apiKey) {
      const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : '<网关根>'
      result.notes.push(
        `Antigravity CLI 的 Key 与地址走环境变量:启动前导出 GEMINI_API_KEY=${apiKey ? '<刚配置的 Key>' : '<Key>'} 与 GOOGLE_GEMINI_BASE_URL=${root}`,
      )
    }
    if (fast === true)
      result.notes.push(
        'Antigravity CLI 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
  }
  if (agentId === 'agy') {
    const root = gatewayBaseUrl ? stripTrailingSlash(gatewayBaseUrl) : '<网关根>'
    const modelRef = model ? `ihui/${String(model).replace(/^ihui\//, '')}` : '<模型>'
    result.notes.push(
      `Antigravity CLI(agy)新版:已写覆盖设置 ${path};启动时导出 GEMINI_API_KEY=<网关 Key> 与 GOOGLE_GEMINI_BASE_URL=${root},并执行 agy --settings "${path}" --model '${modelRef}'`,
    )
    if (fast === true)
      result.notes.push(
        'Antigravity CLI(agy)未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
  }
  if (agentId === 'devin') {
    result.notes.push(
      'Devin 没有第三方网关 endpoint:只写入 agent.model(请填 Devin 自己的模型族名/带 effort 的变体 id),未写网关地址与 Key',
    )
    if (fast === true)
      result.notes.push(
        'Devin 不支持自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
  }
  if (agentId === 'infinitary') {
    result.notes.push(
      `Infinitary 连接文件已写 ${path};请在 Infinitary 的 Settings › Intelligence › Connection file 选择它并按提示输入网关 Key 批准(文件不携带 Key);批准后才列出 IHUI 模型`,
    )
    if (fast === true)
      result.notes.push(
        'Infinitary 连接文件不保存自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
  }
  if (agentId === 'command-code' && (apiKey || gatewayBaseUrl)) {
    result.notes.push(
      'Command Code 拒绝 providers.json 里的明文 Key:已写环境变量引用 $IHUI_API_KEY,启动前请导出 IHUI_API_KEY=<你的网关 Key>',
    )
  }
  if (agentId === 'deepseek-harness' && (apiKey || gatewayBaseUrl)) {
    result.notes.push(
      'DeepSeek Harness 按官方口径用环境变量引用 Key:启动前请导出 IHUI_API_KEY=<你的网关 Key>',
    )
  }
  if ((agentId === 'grok-build' || agentId === 'kigi') && fast === true) {
    result.notes.push(
      '该 Agent 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'cursor-cli') {
    result.notes.push(
      'Cursor CLI 的 cli-config.json 只管理默认 model;自定义网关地址与 Key 需在 Cursor 设置里配置',
    )
    if (fast === true)
      result.notes.push(
        'Cursor CLI 不支持自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
  }
  if (
    (agentId === 'mothx' || agentId === 'penguin-harness' || agentId === 'jcode') &&
    fast === true
  ) {
    result.notes.push(
      '该 Agent 的配置文件没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if ((agentId === 'paseo' || agentId === 'kiro-crew') && fast === true) {
    result.notes.push(
      `${AGENT_LABELS[agentId]} 自身不保存网关请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)`,
    )
  }
  if (
    (agentId === 'bub' ||
      agentId === 'fx' ||
      agentId === 'nanobot' ||
      agentId === 'paimon' ||
      agentId === 'empryo' ||
      agentId === 'muse' ||
      agentId === 'atomcode' ||
      agentId === 'craft-agents' ||
      agentId === 'openbot' ||
      agentId === 'morph' ||
      agentId === 'openpencil' ||
      agentId === 'astrbot' ||
      agentId === 'snow' ||
      agentId === 'grok-app' ||
      agentId === 'miniQ' ||
      agentId === 'miniq' ||
      agentId === 'cc-haha' ||
      agentId === 'copilot-jetbrains' ||
      agentId === 'tuanjie-cowork' ||
      agentId === 'nextai-translator' ||
      agentId === 'open-code-review' ||
      agentId === 'raycast' ||
      agentId === 'liveagent' ||
      agentId === 'deeptutor' ||
      agentId === 't3-code' ||
      agentId === 'openmausbot') &&
    fast === true
  ) {
    result.notes.push(
      '该 Agent 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'grok-app')
    result.notes.push(
      'Grok App:已写入自定义提供方通道,需在其 设置 › Account 对 IHUI 按 Use 才会切换当前路由',
    )
  if (agentId === 'miniq')
    result.notes.push(
      'miniQ:已写入 provider;运行中的 daemon 会保留启动时的 provider,请重启 miniQ 生效',
    )
  if (agentId === 'cc-haha')
    result.notes.push(
      'cc-haha:已写入 providers.json 并设为当前 provider;运行中的桌面版请重启或新开会话',
    )
  if (agentId === 'copilot-jetbrains')
    result.notes.push(
      'Copilot (JetBrains):已写入 byok.json 的 ihui-provider-config / ihui-api-key / ihui-models-config;需重启 JetBrains IDE 后在 Copilot Chat 模型选择器中选 IHUI(需已登录 GitHub 且套餐支持 BYOK)',
    )
  if (agentId === 'tuanjie-cowork')
    result.notes.push(
      'Tuanjie Cowork:已写入 settings.json 的 customModelProviders / customModels 的 ihui 条目;需在模型菜单选 "模型 (IHUI)" 一次,列表未出现时重启 Tuanjie Cowork',
    )
  if (agentId === 'nextai-translator')
    result.notes.push(
      'NextAI Translator:已写入 config.json 的 provider / apiURL / apiURLPath / apiKeys / apiModel;若应用正开着,请重启后再用',
    )
  if (agentId === 'open-code-review')
    result.notes.push(
      'Open Code Review:已写入 config.json 的 custom_providers.ihui 并切到 ihui;每次运行现读配置,无需重启',
    )
  if (agentId === 'raycast')
    result.notes.push(
      'Raycast:已写入 providers.yaml 的 ihui Custom Provider;Raycast 监听文件自动生效,模型在它自己的模型选择器里选(Raycast Pro 才支持自定义 Provider)',
    )
  if (agentId === 'liveagent')
    result.notes.push(
      'LiveAgent:已写入 config.json 的 ihui provider;LiveAgent/K-brain 运行时会用内存里的设置覆盖文件,请先退出 LiveAgent 再改并重启后在模型选择器里选 IHUI',
    )
  if (agentId === 'deeptutor')
    result.notes.push(
      'DeepTutor:已写入 model_catalog.json 的 llm-profile-ihui 并设为当前聊天模型;若 Open DeepTutor 正开着请重启;知识库还需另配 embedding 模型',
    )
  if (agentId === 't3-code')
    result.notes.push(
      'T3 Code:已写入 settings.json 的 providerInstances.ihui(Claude Agent 驱动,含网关地址与认证环境变量、自定义模型);Codex 驱动实例未写入;请在 T3 的模型选择器里选 IHUI,开着时请重启',
    )
  if (agentId === 'openmausbot')
    result.notes.push(
      'OpenMausBot:已写入 config.json 的 instances.ihui(Claude Agent 端点);修改前请先完全退出 OpenMausBot,否则它退出/保存时会用内存里的引擎表覆盖文件;若文件里还没有 instances 映射请先启动一次 OpenMausBot 让它落盘默认引擎后再运行本命令',
    )
  if (agentId === 'pencil')
    result.notes.push(
      'Pencil:已写 ~/.pencil/models.json 的 providers.ihui(Pi 格式,openai-completions 指向网关 /v1);模型需在 Pencil 的 agent 模型选择器里选;开着请重启',
    )
  if (agentId === 'kiro-crew') {
    if (kiroCrewPinned({ home: base, env })) {
      result.notes.push(
        'Kiro Crew:检测到 config.local.json 已设置 agent.acp_backend,它优先于 config.json,本工具不覆盖;请在那份文件里改为 opencode',
      )
    } else {
      result.notes.push(
        'Kiro Crew:已写 config.json 的 agent.acp_backend 与 agent.member_acp_backend 为 opencode;需同时运行 opencode 的 apply 让 OpenCode 指向 IHUI 网关;重启 Kiro Crew 生效',
      )
    }
  }
  if (agentId === 'paseo')
    result.notes.push(
      'Paseo:已写 config.json 的 agents.providers.claude.additionalModels(标记 "' +
        PASEO_MARK +
        '");Paseo 自己的 Claude 模型列表需重启它的守护进程;网关地址与 Key 由 Claude Code 配置承载,请同时运行 claude-code 的 apply',
    )
  if (agentId === 'morph') result.notes.push('Mister Morph 改完需重启 morph 会话生效')
  if (agentId === 'openpencil')
    result.notes.push(
      'OpenPencil 启动时读并退出时整份写回:改动前请先退出 OpenPencil,再打开并在聊天模型选择器选 IHUI',
    )
  if (agentId === 'astrbot')
    result.notes.push(
      'AstrBot 启动时读一次配置:改完需重启 AstrBot;重启前在 WebUI 保存会整份写回覆盖本次改动',
    )
  if (agentId === 'atomcode')
    result.notes.push('AtomCode 启动时读配置:改完需重启 atomcode 会话生效')
  if (agentId === 'craft-agents')
    result.notes.push('Craft Agents 实时读配置:新会话立即生效,已开会话保持原连接')
  if (agentId === 'openbot')
    result.notes.push(
      'OpenBot 启动时读一次自定义端点:需重启 OpenBot;在它里新增/编辑端点会整份写回,请先改完再加',
    )
  if (agentId === 'empryo' && gatewayBaseUrl) {
    result.notes.push(
      'Empryo 的 provider 通过 envVar 引用 Key:启动前请导出 IHUI_API_KEY=<你的网关 Key>(或改用本机回环网关免鉴权入口)',
    )
  }
  if (agentId === 'bub' && (gatewayBaseUrl || apiKey)) {
    result.notes.push('Bub 在启动时读取 config.yml:改完请重开已打开的 bub 会话')
  }
  if (agentId === 'fx' && (gatewayBaseUrl || apiKey)) {
    result.notes.push('fx 采用免 Key 的本地网关入口(auth none);远程网关请在 fx 自己的配置里补鉴权')
  }
  if (agentId === 'oi' && (gatewayBaseUrl || apiKey)) {
    result.notes.push(
      'oi 不接受 config.json 里的明文 api_key:本机回环网关由 oi 自动带 Bearer local,远程网关请在 oi 自己的凭据(环境变量或钥匙串)里配置 Key',
    )
  }
  if (agentId === 'oi' && fast === true) {
    result.notes.push(
      'oi 的配置文件没有通用自定义请求头入口,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
    )
  }
  if (agentId === 'mistral-vibe') {
    if (apiKey || gatewayBaseUrl) {
      result.notes.push(
        'Mistral Vibe 按官方口径用环境变量引用 Key:启动前请导出 IHUI_API_KEY=<你的网关 Key>',
      )
    }
    if (fast === true) {
      result.notes.push(
        'Mistral Vibe 未写入自定义请求头,fast 档未写入(gateway 侧仍可用 RELAY_FAST_MODE 全局开启)',
      )
    }
  }
  if (!changed) {
    try {
      result.after = readAgentStateFromText(agentId, next, before)
    } catch {
      /* 预览失败不影响主结果 */
    }
    return result
  }
  try {
    result.after = readAgentStateFromText(agentId, next, before)
  } catch {
    result.after = before
  }
  if (dryRun) return result
  if (existsSync(path)) result.backupPath = backupFile(path, agentId, base)
  atomicWrite(path, next)
  return result
}

/** 列出已记录可撤销快照的 Agent(按撤销账本)。 */
export function listAppliedAgents({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  const data = readApplyJournal(base)
  return Object.entries(data.agents ?? {})
    .map(([agentId, entry]) => ({
      agent: agentId,
      label: AGENT_LABELS[agentId] ?? agentId,
      updatedAt: entry.updatedAt ?? null,
      files: (entry.files ?? []).map((f) => ({ path: f.path, existed: f.existed === true })),
    }))
    .sort((a, b) => a.agent.localeCompare(b.agent))
}

/** 撤销某个 Agent 的网关接入:把首次接入前的本地文件快照还原(新建的文件则删除)。 */
export function unapplyAgentConfig(agentId, { home, env = process.env, dryRun = false } = {}) {
  if (!isAgentId(agentId)) throw new Error(`未知的 Agent: ${agentId}`)
  const base = home || resolveAgentHome(env)
  const data = readApplyJournal(base)
  const entry = data.agents?.[agentId]
  const baseResult = {
    agent: agentId,
    label: AGENT_LABELS[agentId],
    changed: false,
    dryRun,
    restored: [],
    removed: [],
    unchanged: [],
    notes: [],
  }
  if (!entry || !Array.isArray(entry.files) || entry.files.length === 0) {
    baseResult.notes.push(
      '没有可撤销的本地文件快照(该 Agent 尚未通过本工具写入,或它走应用内部 API / 系统偏好设置,请在应用内移除 IHUI 提供方)',
    )
    return baseResult
  }
  for (const file of entry.files) {
    const path = isAbsolute(file.path) ? file.path : join(base, file.path)
    if (file.existed) {
      const before = Buffer.from(file.beforeBase64 ?? '', 'base64')
      const current = existsSync(path) ? readFileSync(path) : null
      if (current && current.equals(before)) {
        baseResult.unchanged.push(path)
      } else if (dryRun) {
        baseResult.restored.push(path)
      } else {
        atomicWrite(path, before)
        baseResult.restored.push(path)
      }
    } else if (existsSync(path) && dryRun) {
      baseResult.removed.push(path)
    } else if (existsSync(path)) {
      rmSync(path, { force: true })
      baseResult.removed.push(path)
    } else {
      baseResult.unchanged.push(path)
    }
  }
  baseResult.changed = baseResult.restored.length + baseResult.removed.length > 0
  if (!dryRun) {
    delete data.agents[agentId]
    writeApplyJournal(base, data)
  }
  return baseResult
}

function readAgentStateFromText(agentId, raw, base) {
  // 用临时文件读状态太重;按原文走同一套解析,保证与 readAgentState 同形
  return stateFromFields(parseAgentFields(agentId, raw), { ...base, exists: true, error: null })
}

/** 可用环境变量补丁「免写配置」直接启动的 Agent 与默认可执行文件名。 */
export const LAUNCH_AGENT_BINARIES = {
  'claude-code': 'claude',
  'gemini-cli': 'gemini',
  'qwen-code': 'qwen',
}

/**
 * 「不改配置文件」的启动环境(2026-12-20,对标 Magpie claude-magpie 启动器):
 * 返回要覆盖到子进程的环境变量集合({ set, unset }),绝不读写任何 Agent 配置文件。
 * 支持 claude-code(ANTHROPIC_ 系列 + 分级模型 + 快模式头)、gemini-cli(GEMINI_ 与 GOOGLE_GEMINI_ 系列)、
 * qwen-code(OPENAI_ 系列);其他 Agent 没有稳定的纯环境变量入口,请先用 apply / profile use。
 */
export function buildLaunchEnv(
  agentId,
  { gatewayBaseUrl, apiKey, model, fast, tiers, baseEnv = process.env } = {},
) {
  const set = {}
  const unset = []
  if (agentId === 'claude-code') {
    if (gatewayBaseUrl)
      set.ANTHROPIC_BASE_URL = `${stripTrailingSlash(gatewayBaseUrl)}/v1/anthropic`
    if (apiKey) set.ANTHROPIC_API_KEY = apiKey
    if (model) set.ANTHROPIC_MODEL = model
    const tierPatch = normalizeClaudeTiers(tiers)
    if (tierPatch) {
      for (const key of CLAUDE_TIER_KEYS) {
        if (tierPatch[key]) set[CLAUDE_TIER_MODEL_ENV[key]] = tierPatch[key]
        else if (tierPatch[key] === '') unset.push(CLAUDE_TIER_MODEL_ENV[key])
      }
    }
    if (fast !== undefined) {
      const merged = mergeHeaderLines(
        baseEnv?.ANTHROPIC_CUSTOM_HEADERS,
        FAST_HEADER_NAME,
        '1',
        fast,
      )
      if (merged) set.ANTHROPIC_CUSTOM_HEADERS = merged
      else unset.push('ANTHROPIC_CUSTOM_HEADERS')
    }
    return { set, unset }
  }
  if (agentId === 'gemini-cli') {
    if (apiKey) set.GEMINI_API_KEY = apiKey
    if (gatewayBaseUrl) set.GOOGLE_GEMINI_BASE_URL = stripTrailingSlash(gatewayBaseUrl)
    if (model) set.GEMINI_MODEL = model
    return { set, unset }
  }
  if (agentId === 'qwen-code') {
    if (apiKey) set.OPENAI_API_KEY = apiKey
    if (gatewayBaseUrl) set.OPENAI_BASE_URL = `${stripTrailingSlash(gatewayBaseUrl)}/v1`
    if (model) set.OPENAI_MODEL = model
    return { set, unset }
  }
  throw new Error(
    `launch 仅支持 claude-code / gemini-cli / qwen-code(当前: ${agentId});其它 Agent 请用 apply 或 profile use 写配置`,
  )
}

/** 列出全部 Agent 的当前配置快照。 */
export function readAllAgentStates({ home, env = process.env } = {}) {
  const base = home || resolveAgentHome(env)
  return AGENT_IDS.map((id) => readAgentState(id, { home: base, env }))
}

export { deleteEnvValue }
