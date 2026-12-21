#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * relay-agent-config 单测(2026-12-20 立):钉住「手术式编辑保留原格式 + 原子写 + 备份 + Profiles 一键切换」。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'

import {
  setJsonPath,
  getJsonPath,
  deleteJsonPath,
} from '../lib/relay-agent-config/surgical-json.mjs'
import {
  setTomlValue,
  getTomlValue,
  getTomlRaw,
  deleteTomlKey,
} from '../lib/relay-agent-config/surgical-toml.mjs'
import { setEnvValue, getEnvValue, parseEnvFile } from '../lib/relay-agent-config/surgical-env.mjs'
import {
  getYamlScalar,
  getYamlMappingScalar,
  getYamlPathScalar,
  setYamlMappingScalar,
} from '../lib/relay-agent-config/surgical-yaml.mjs'
import {
  applyAgentConfig,
  buildLaunchEnv,
  listAppliedAgents,
  readAgentState,
  unapplyAgentConfig,
} from '../lib/relay-agent-config/agents.mjs'
import { filterGatewayModels, groupGatewayModels } from '../lib/relay-agent-config/gateway.mjs'
import {
  appendFindings,
  diagnoseLocalConfig,
  formatDoctorLines,
  runOnlineChecks,
} from '../lib/relay-agent-config/doctor.mjs'
import { createServer } from 'node:http'
import {
  listProfiles,
  upsertProfile,
  useProfile,
  deleteProfile,
  getProfile,
  loadProfileStore,
  renameProfile,
  saveProfileStore,
} from '../lib/relay-agent-config/profiles.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const CLI = join(ROOT, 'scripts', 'relay-agent-config.mjs')

function withTmp(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-agent-config-'))
  try {
    return fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function runCli(home, args, extraEnv = {}) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      IHUI_AGENT_CONFIG_HOME: home,
      IHUI_RELAY_PROFILES_PATH: join(home, '.ihui-relay', 'profiles.json'),
      ...extraEnv,
    },
  })
}

test('surgical-json:只改目标键,原有缩进/键序/其它键原样保留', () => {
  const raw = `{\n    "theme": "dark",\n    "env": {\n        "FOO": "bar"\n    },\n    "model": "old"\n}\n`
  const next = setJsonPath(raw, ['env', 'ANTHROPIC_BASE_URL'], 'https://aizhs.top/v1/anthropic')
  assert.match(next, /^    "theme": "dark",$/m, '无关键缩进不变')
  assert.match(next, /^    "model": "old"$/m, '其它键不重排')
  assert.match(next, /^        "FOO": "bar",$/m, '已有 env 键保留')
  const parsed = JSON.parse(next)
  assert.equal(parsed.env.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
  assert.equal(parsed.env.FOO, 'bar')
  // 已有键再改:直接替换值
  const again = setJsonPath(next, ['env', 'FOO'], 'baz')
  assert.equal(JSON.parse(again).env.FOO, 'baz')
  assert.equal(JSON.parse(again).env.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
})

test('surgical-json:缺父对象时按现有缩进补建', () => {
  const raw = `{\n  "model": "x"\n}\n`
  const next = setJsonPath(raw, ['env', 'ANTHROPIC_API_KEY'], 'sk-test-1234567890')
  const parsed = JSON.parse(next)
  assert.equal(parsed.model, 'x')
  assert.equal(parsed.env.ANTHROPIC_API_KEY, 'sk-test-1234567890')
  assert.match(next, /"env": \{\n {4}"ANTHROPIC_API_KEY"/)
})

test('surgical-json:空文件从 {} 起步', () => {
  const next = setJsonPath('', ['a', 'b'], 1)
  assert.deepEqual(JSON.parse(next), { a: { b: 1 } })
  assert.equal(getJsonPath(next, ['a', 'b']), 1)
  assert.equal(getJsonPath(next, ['a', 'c']), undefined)
})

test('deleteJsonPath:删除目标键后仍是合法 JSON,其余键保留', () => {
  const raw = `{\n  "env": {\n    "A": "1",\n    "B": "2"\n  },\n  "model": "m"\n}\n`
  const next = deleteJsonPath(raw, ['env', 'A'])
  const parsed = JSON.parse(next)
  assert.deepEqual(parsed, { env: { B: '2' }, model: 'm' })
  const last = deleteJsonPath(next, ['env', 'B'])
  assert.deepEqual(JSON.parse(last), { env: {}, model: 'm' })
})

test('surgical-toml:替换值保留行尾注释,追加段落不碰已有内容', () => {
  const raw = `# Codex 配置\nmodel = "gpt-5" # 默认模型\napproval_policy = "on-request"\n\n[model_providers.other]\nname = "Other"\nbase_url = "https://x"\n`
  let next = setTomlValue(raw, '', 'model', 'group/daily')
  assert.match(next, /^model = "group\/daily" # 默认模型$/m)
  next = setTomlValue(next, 'model_providers.ihui', 'base_url', 'https://aizhs.top/v1')
  next = setTomlValue(next, 'model_providers.ihui', 'name', 'IHUI Gateway')
  assert.match(next, /^# Codex 配置$/m)
  assert.match(next, /^approval_policy = "on-request"$/m)
  assert.match(next, /^\[model_providers\.other\]$/m)
  assert.equal(getTomlValue(next, 'model_providers.ihui', 'base_url'), 'https://aizhs.top/v1')
  assert.equal(getTomlValue(next, 'model_providers.ihui', 'name'), 'IHUI Gateway')
  assert.equal(getTomlValue(next, '', 'model'), 'group/daily')
  // 再写一次 base_url(更新)不产生重复段落
  next = setTomlValue(next, 'model_providers.ihui', 'base_url', 'https://b.ai/v1')
  assert.equal((next.match(/\[model_providers\.ihui\]/g) ?? []).length, 1)
  assert.equal(getTomlValue(next, 'model_providers.ihui', 'base_url'), 'https://b.ai/v1')
})

test('surgical-toml:内联表与删除键', () => {
  let text = setTomlValue('', 'model_providers.ihui', 'http_headers', { 'X-IHUI-Fast-Mode': '1' })
  assert.match(
    getTomlRaw(text, 'model_providers.ihui', 'http_headers') ?? '',
    /"X-IHUI-Fast-Mode" = "1"/,
  )
  text = deleteTomlKey(text, 'model_providers.ihui', 'http_headers')
  assert.equal(getTomlRaw(text, 'model_providers.ihui', 'http_headers'), null)
  assert.match(text, /^\[model_providers\.ihui\]$/m)
})

test('surgical-env:替换/追加/保留注释', () => {
  const raw = '# Gemini 配置\nFOO=bar\nGEMINI_MODEL=old\n# 尾注\n'
  let next = setEnvValue(raw, 'GEMINI_MODEL', 'gemini-2.5-pro')
  assert.match(next, /^GEMINI_MODEL=gemini-2\.5-pro$/m)
  assert.match(next, /^# Gemini 配置$/m)
  assert.match(next, /^FOO=bar$/m)
  next = setEnvValue(next, 'GEMINI_API_KEY', 'sk-x y#1')
  assert.equal(getEnvValue(next, 'GEMINI_API_KEY'), 'sk-x y#1')
  assert.equal(parseEnvFile(next).get('FOO'), 'bar')
})

test('applyAgentConfig claude-code:写 env/model、备份原文件、Key 只回掩码', () => {
  withTmp((home) => {
    const dir = join(home, '.claude')
    mkdirSync(dir, { recursive: true })
    const settings = join(dir, 'settings.json')
    const original = `{\n  "theme": "dark",\n  "env": {\n    "FOO": "bar"\n  }\n}\n`
    writeFileSync(settings, original, 'utf8')
    const res = applyAgentConfig('claude-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-abcdefghijklmnop',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    const text = readFileSync(settings, 'utf8')
    const parsed = JSON.parse(text)
    assert.equal(parsed.env.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
    assert.equal(parsed.env.ANTHROPIC_API_KEY, 'sk-abcdefghijklmnop')
    assert.equal(parsed.model, 'group/daily')
    assert.equal(parsed.env.FOO, 'bar')
    assert.match(parsed.env.ANTHROPIC_CUSTOM_HEADERS, /X-IHUI-Fast-Mode: 1/)
    // 备份原文件
    const backupDir = join(home, '.ihui-relay', 'backups')
    const backups = readdirSync(backupDir).filter((f) => f.startsWith('claude-code-'))
    assert.equal(backups.length, 1)
    assert.equal(readFileSync(join(backupDir, backups[0]), 'utf8'), original)
    // 返回状态里 Key 只有掩码
    assert.ok(!JSON.stringify(res).includes('sk-abcdefghijklmnop'))
    assert.equal(res.after.apiKeyMasked, 'sk-a****mnop')
    // 幂等:再 apply 一次无变化、不再备份
    const again = applyAgentConfig('claude-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-abcdefghijklmnop',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(again.changed, false)
    assert.equal(readdirSync(backupDir).length, 1)
    // 关掉 fast 摘掉请求头
    const off = applyAgentConfig('claude-code', { fast: false, home })
    assert.equal(off.changed, true)
    const offParsed = JSON.parse(readFileSync(settings, 'utf8'))
    assert.equal(offParsed.env.ANTHROPIC_CUSTOM_HEADERS, undefined)
  })
})

test('applyAgentConfig codex:替换 model 保留注释,fast 开关只动 http_headers', () => {
  withTmp((home) => {
    const dir = join(home, '.codex')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    const original = `# 我的 Codex 配置\nmodel = "gpt-5" # 旧模型\napproval_policy = "on-request"\n`
    writeFileSync(cfg, original, 'utf8')
    const res = applyAgentConfig('codex', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'ihui_key.sec',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    const text = readFileSync(cfg, 'utf8')
    assert.match(text, /^# 我的 Codex 配置$/m)
    assert.match(text, /^model = "group\/daily" # 旧模型$/m)
    assert.match(text, /^approval_policy = "on-request"$/m)
    assert.equal(getTomlValue(text, '', 'model_provider'), 'ihui')
    assert.equal(getTomlValue(text, 'model_providers.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(text, 'model_providers.ihui', 'wire_api'), 'responses')
    assert.equal(getTomlValue(text, 'auth', 'api_key'), 'ihui_key.sec')
    assert.match(getTomlRaw(text, 'model_providers.ihui', 'http_headers') ?? '', /X-IHUI-Fast-Mode/)
    // 重复 apply 幂等
    const again = applyAgentConfig('codex', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'ihui_key.sec',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(again.changed, false)
    // 关闭 fast
    const off = applyAgentConfig('codex', { fast: false, home })
    assert.equal(off.changed, true)
    const offText = readFileSync(cfg, 'utf8')
    assert.equal(getTomlRaw(offText, 'model_providers.ihui', 'http_headers'), null)
    assert.equal(getTomlValue(offText, 'model_providers.ihui', 'base_url'), 'https://aizhs.top/v1')
  })
})

test('applyAgentConfig gemini-cli:.env 幂等更新,不重复键', () => {
  withTmp((home) => {
    const dir = join(home, '.gemini')
    mkdirSync(dir, { recursive: true })
    const f = join(dir, '.env')
    writeFileSync(f, '# 保留注释\nOTHER=1\n', 'utf8')
    const res = applyAgentConfig('gemini-cli', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'gk-123',
      model: 'gemini-2.5-pro',
      home,
    })
    assert.equal(res.changed, true)
    const text = readFileSync(f, 'utf8')
    assert.match(text, /^# 保留注释$/m)
    assert.match(text, /^OTHER=1$/m)
    assert.match(text, /^GOOGLE_GEMINI_BASE_URL=https:\/\/aizhs\.top$/m)
    assert.match(text, /^GEMINI_MODEL=gemini-2\.5-pro$/m)
    const again = applyAgentConfig('gemini-cli', { model: 'gemini-2.5-flash', home })
    assert.equal(again.changed, true)
    const text2 = readFileSync(f, 'utf8')
    assert.equal((text2.match(/^GEMINI_MODEL=/gm) ?? []).length, 1)
    assert.equal(getEnvValue(text2, 'GEMINI_MODEL'), 'gemini-2.5-flash')
  })
})

test('applyAgentConfig dry-run 不写盘、不备份', () => {
  withTmp((home) => {
    const res = applyAgentConfig('claude-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-aaaabbbbccccdddd',
      model: 'm',
      home,
      dryRun: true,
    })
    assert.equal(res.changed, true)
    assert.equal(res.dryRun, true)
    assert.equal(existsSync(join(home, '.claude', 'settings.json')), false)
    assert.equal(existsSync(join(home, '.ihui-relay', 'backups')), false)
    assert.equal(res.after.model, 'm')
  })
})

test('profiles:保存/列表/一键切换/dry-run/删除', () => {
  withTmp((home) => {
    upsertProfile(
      'focus',
      {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-focus1234567890',
        fast: true,
        models: {
          'claude-code': 'group/fast',
          codex: 'group/fast',
          'gemini-cli': 'gemini-2.5-pro',
        },
      },
      { home },
    )
    upsertProfile(
      'budget',
      { gatewayBaseUrl: 'https://aizhs.top', models: { codex: 'group/cheap' } },
      { home },
    )
    const list = listProfiles({ home })
    assert.equal(list.length, 2)
    assert.ok(!JSON.stringify(list).includes('sk-focus1234567890'), '列表不回显完整 Key')

    const dry = useProfile('focus', { home, dryRun: true })
    assert.equal(existsSync(join(home, '.claude', 'settings.json')), false)
    assert.equal(dry.active, null)

    const res = useProfile('focus', { home })
    assert.equal(res.active, 'focus')
    const claude = JSON.parse(readFileSync(join(home, '.claude', 'settings.json'), 'utf8'))
    assert.equal(claude.model, 'group/fast')
    assert.equal(claude.env.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
    const codexText = readFileSync(join(home, '.codex', 'config.toml'), 'utf8')
    assert.equal(getTomlValue(codexText, '', 'model'), 'group/fast')
    assert.match(
      getTomlRaw(codexText, 'model_providers.ihui', 'http_headers') ?? '',
      /X-IHUI-Fast-Mode/,
    )
    assert.equal(
      getEnvValue(readFileSync(join(home, '.gemini', '.env'), 'utf8'), 'GEMINI_MODEL'),
      'gemini-2.5-pro',
    )
    assert.equal(loadProfileStore({ home }).store.active, 'focus')

    // 只切 codex 到 budget --agent 能力由 useProfile onlyAgent 提供
    const only = useProfile('budget', { home, onlyAgent: 'codex' })
    assert.equal(only.results.length, 1)
    assert.equal(
      getTomlValue(readFileSync(join(home, '.codex', 'config.toml'), 'utf8'), '', 'model'),
      'group/cheap',
    )

    const del = deleteProfile('budget', { home })
    assert.equal(del.deleted, true)
    assert.equal(listProfiles({ home }).length, 1)
  })
})

test('applyAgentConfig opencode:同时写 provider.ihui 官方结构与 models.openai 约定,保留原键且幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'opencode')
    mkdirSync(dir, { recursive: true })
    const f = join(dir, 'opencode.json')
    writeFileSync(
      f,
      '{\n  "$schema": "https://opencode.ai/config.json",\n  "theme": "tokyo"\n}\n',
      'utf8',
    )
    const res = applyAgentConfig('opencode', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-oc-1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    const parsed = JSON.parse(readFileSync(f, 'utf8'))
    assert.equal(parsed.$schema, 'https://opencode.ai/config.json')
    assert.equal(parsed.theme, 'tokyo')
    assert.equal(parsed.models.openai.base_url, 'https://aizhs.top/v1')
    assert.equal(parsed.models.openai.api_key, 'sk-oc-1234567890')
    assert.equal(parsed.provider.ihui.options.baseURL, 'https://aizhs.top/v1')
    assert.equal(parsed.provider.ihui.options.apiKey, 'sk-oc-1234567890')
    assert.equal(parsed.provider.ihui.npm, '@ai-sdk/openai-compatible')
    assert.deepEqual(parsed.provider.ihui.models['group/daily'], {})
    assert.equal(parsed.model, 'ihui/group/daily')
    assert.ok(
      res.notes.some((n) => n.includes('fast')),
      'fast 档不写入要有说明',
    )
    assert.ok(!JSON.stringify(res).includes('sk-oc-1234567890'), '返回状态只给掩码')
    const state = readAgentState('opencode', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'ihui/group/daily')
    const again = applyAgentConfig('opencode', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-oc-1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(again.changed, false)
  })
})

test('TUI 菜单:管道输入可驱动查看状态/保存 Profile/列出/退出,Key 只显示掩码', () => {
  withTmp((home) => {
    const TUI = join(ROOT, 'scripts', 'relay-agent-tui.mjs')
    const r = spawnSync(process.execPath, [TUI], {
      encoding: 'utf8',
      input: '1\n4\nui-prof\nhttps://aizhs.top\nsk-tui1234567890\nm-1\n2\n0\n',
      env: {
        ...process.env,
        IHUI_AGENT_CONFIG_HOME: home,
        IHUI_RELAY_PROFILES_PATH: join(home, '.ihui-relay', 'profiles.json'),
      },
      timeout: 20000,
    })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /IHUI 网关 · Agent 接入终端/)
    assert.match(r.stdout, /Claude Code/)
    assert.match(r.stdout, /profile「ui-prof」已保存/)
    assert.match(r.stdout, /  ui-prof  网关=https:\/\/aizhs\.top/)
    assert.ok(!r.stdout.includes('sk-tui1234567890'), '完整 Key 不得出现在终端输出')
    assert.match(r.stdout, /sk-t\*\*\*\*7890/)
    const store = JSON.parse(readFileSync(join(home, '.ihui-relay', 'profiles.json'), 'utf8'))
    assert.equal(store.profiles['ui-prof'].gatewayBaseUrl, 'https://aizhs.top')
    assert.equal(store.profiles['ui-prof'].models.opencode, 'm-1')
  })
})

test('CLI status --json:只输出掩码,不泄露完整 Key', () => {
  withTmp((home) => {
    mkdirSync(join(home, '.claude'), { recursive: true })
    writeFileSync(
      join(home, '.claude', 'settings.json'),
      JSON.stringify({
        model: 'group/daily',
        env: {
          ANTHROPIC_API_KEY: 'sk-supersecretvalue',
          ANTHROPIC_BASE_URL: 'https://aizhs.top/v1/anthropic',
        },
      }),
      'utf8',
    )
    const r = runCli(home, ['status', '--json'])
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.equal(Array.isArray(out.agents), true)
    assert.equal(
      out.agents.some((a) => a.agent === 'claude-code'),
      true,
    )
    assert.ok(!r.stdout.includes('sk-supersecretvalue'), '完整 Key 不得出现在输出')
    assert.match(r.stdout, /sk-s\*\*\*\*alue/)
  })
})

test('CLI apply 未知 Agent 退出码 2;真实命令写盘并回显中文摘要', () => {
  withTmp((home) => {
    const bad = runCli(home, ['apply', 'nope', '--base', 'https://aizhs.top'])
    assert.equal(bad.status, 2)
    // 已有配置文件才会产生备份;预置一份模拟真机现状
    mkdirSync(join(home, '.claude'), { recursive: true })
    writeFileSync(join(home, '.claude', 'settings.json'), '{\n  "theme": "dark"\n}\n', 'utf8')
    const ok = runCli(home, [
      'apply',
      'claude-code',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-cli1234567890ab',
      '--model',
      'group/daily',
    ])
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /Claude Code/)
    assert.match(ok.stdout, /备份/)
    const state = readAgentState('claude-code', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1/anthropic')
    assert.ok(!ok.stdout.includes('sk-cli1234567890ab'))
  })
})

test('buildLaunchEnv:只产出环境变量补丁(含 fast 增删与分级模型清空),拒绝非 claude-code', () => {
  const env = buildLaunchEnv('claude-code', {
    gatewayBaseUrl: 'https://aizhs.top/',
    apiKey: 'sk-launch1234567890',
    model: 'group/daily',
    tiers: { opus: 'claude-opus-4', sonnet: 'group/sonnet', haiku: '' },
    fast: true,
    baseEnv: { ANTHROPIC_CUSTOM_HEADERS: 'X-Other: 1' },
  })
  assert.equal(env.set.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
  assert.equal(env.set.ANTHROPIC_API_KEY, 'sk-launch1234567890')
  assert.equal(env.set.ANTHROPIC_MODEL, 'group/daily')
  assert.equal(env.set.ANTHROPIC_DEFAULT_OPUS_MODEL, 'claude-opus-4')
  assert.equal(env.set.ANTHROPIC_DEFAULT_SONNET_MODEL, 'group/sonnet')
  assert.equal(env.unset.includes('ANTHROPIC_DEFAULT_HAIKU_MODEL'), true)
  assert.match(env.set.ANTHROPIC_CUSTOM_HEADERS, /X-Other: 1/)
  assert.match(env.set.ANTHROPIC_CUSTOM_HEADERS, /X-IHUI-Fast-Mode: 1/)
  const off = buildLaunchEnv('claude-code', {
    fast: false,
    baseEnv: { ANTHROPIC_CUSTOM_HEADERS: 'X-IHUI-Fast-Mode: 1' },
  })
  assert.deepEqual(off.set, {})
  assert.deepEqual(off.unset, ['ANTHROPIC_CUSTOM_HEADERS'])
  assert.throws(
    () => buildLaunchEnv('codex', { gatewayBaseUrl: 'https://aizhs.top' }),
    /claude-code/,
  )
})

test('CLI launch --dry-run --json:回落到 active profile、档位叠加命令行,且不改 settings.json', () => {
  withTmp((home) => {
    const settingsPath = join(home, '.claude', 'settings.json')
    mkdirSync(join(home, '.claude'), { recursive: true })
    writeFileSync(settingsPath, '{\n  "theme": "dark"\n}\n', 'utf8')
    const save = runCli(home, [
      'profile',
      'save',
      'daily',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-prof1234567890',
      '--model-claude',
      'group/daily',
      '--opus',
      'opus-x',
      '--sonnet',
      'sonnet-x',
      '--fast',
    ])
    assert.equal(save.status, 0, save.stderr)
    const use = runCli(home, ['profile', 'use', 'daily'])
    assert.equal(use.status, 0, use.stderr)
    const afterUse = readFileSync(settingsPath, 'utf8')
    assert.notEqual(afterUse, '{\n  "theme": "dark"\n}\n', 'profile use 应写入 Claude 分级模型')
    const dry = runCli(home, [
      'launch',
      'claude-code',
      '--haiku',
      'haiku-x',
      '--dry-run',
      '--json',
      '--',
      '--resume',
    ])
    assert.equal(dry.status, 0, dry.stderr)
    assert.ok(!dry.stdout.includes('sk-prof1234567890'), '完整 Key 不得出现在输出')
    const out = JSON.parse(dry.stdout)
    assert.equal(out.dryRun, true)
    assert.equal(out.wroteFiles, false)
    assert.deepEqual(out.args, ['--resume'])
    assert.equal(out.envPreview.ANTHROPIC_BASE_URL, 'https://aizhs.top/v1/anthropic')
    assert.equal(out.envPreview.ANTHROPIC_MODEL, 'group/daily')
    assert.equal(out.envPreview.ANTHROPIC_DEFAULT_OPUS_MODEL, 'opus-x')
    assert.equal(out.envPreview.ANTHROPIC_DEFAULT_SONNET_MODEL, 'sonnet-x')
    assert.equal(out.envPreview.ANTHROPIC_DEFAULT_HAIKU_MODEL, 'haiku-x')
    assert.match(out.envPreview.ANTHROPIC_CUSTOM_HEADERS, /X-IHUI-Fast-Mode: 1/)
    assert.equal(readFileSync(settingsPath, 'utf8'), afterUse, 'launch 不得修改配置文件')
    const bad = runCli(home, ['launch', 'codex'])
    assert.equal(bad.status, 2)
    const missing = runCli(home, ['launch', 'claude-code', '--dry-run'], {
      IHUI_AGENT_CONFIG_HOME: home,
      IHUI_RELAY_PROFILES_PATH: join(home, 'no-profile.json'),
    })
    assert.equal(missing.status, 2)
  })
})

test('CLI apply --opus/--sonnet/--haiku:写 Claude 分级模型、空串清空、非 Claude 拒绝', () => {
  withTmp((home) => {
    const r = runCli(home, [
      'apply',
      'claude-code',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-tier1234567890',
      '--model',
      'group/daily',
      '--opus',
      'claude-opus-4',
      '--sonnet',
      'claude-sonnet-4',
      '--haiku',
      'claude-haiku-4',
    ])
    assert.equal(r.status, 0, r.stderr)
    let state = readAgentState('claude-code', { home })
    assert.equal(state.tiers.opus, 'claude-opus-4')
    assert.equal(state.tiers.sonnet, 'claude-sonnet-4')
    assert.equal(state.tiers.haiku, 'claude-haiku-4')
    assert.equal(state.model, 'group/daily')
    const clear = runCli(home, ['apply', 'claude-code', '--opus', ''])
    assert.equal(clear.status, 0, clear.stderr)
    state = readAgentState('claude-code', { home })
    assert.equal(state.tiers.opus, null)
    assert.equal(state.tiers.sonnet, 'claude-sonnet-4')
    const parsed = JSON.parse(readFileSync(join(home, '.claude', 'settings.json'), 'utf8'))
    assert.equal('ANTHROPIC_DEFAULT_OPUS_MODEL' in parsed.env, false)
    const bad = runCli(home, ['apply', 'codex', '--opus', 'x'])
    assert.equal(bad.status, 2)
    const status = runCli(home, ['status'])
    assert.match(status.stdout, /分级模型: sonnet=claude-sonnet-4 haiku=claude-haiku-4/)
  })
})

test('CLI launch 真启动:环境变量注入成功、透传参数、不写配置文件', () => {
  withTmp((home) => {
    const probe = join(home, 'probe.mjs')
    writeFileSync(
      probe,
      'process.stdout.write(JSON.stringify({ base: process.env.ANTHROPIC_BASE_URL, key: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL, opus: process.env.ANTHROPIC_DEFAULT_OPUS_MODEL, headers: process.env.ANTHROPIC_CUSTOM_HEADERS, argv: process.argv.slice(2) }))',
      'utf8',
    )
    const r = runCli(
      home,
      [
        'launch',
        'claude-code',
        '--base',
        'https://aizhs.top',
        '--key',
        'sk-real-launch-1234567890',
        '--model',
        'group/daily',
        '--opus',
        'claude-opus-4',
        '--fast',
        '--',
        probe,
        '--resume',
      ],
      { IHUI_CLAUDE_BIN: 'node' },
    )
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.equal(out.base, 'https://aizhs.top/v1/anthropic')
    assert.equal(out.key, 'sk-real-launch-1234567890')
    assert.equal(out.model, 'group/daily')
    assert.equal(out.opus, 'claude-opus-4')
    assert.match(out.headers, /X-IHUI-Fast-Mode: 1/)
    assert.deepEqual(out.argv, ['--resume'])
    assert.equal(
      existsSync(join(home, '.claude', 'settings.json')),
      false,
      'launch 不得创建/修改 settings.json',
    )
  })
})

test('applyAgentConfig qwen-code:写 ~/.qwen/.env 三个 OPENAI_* 键、保留注释、幂等、Key 只回掩码', () => {
  withTmp((home) => {
    mkdirSync(join(home, '.qwen'), { recursive: true })
    writeFileSync(join(home, '.qwen', '.env'), '# keep me\nFOO="bar"\n', 'utf8')
    const env0 = { ...process.env, IHUI_QWEN_CLI_VERSION: '0.12.0' }
    const res = applyAgentConfig('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-qwen1234567890',
      model: 'group/daily',
      home,
      env: env0,
    })
    assert.equal(res.changed, true)
    assert.ok(!JSON.stringify(res).includes('sk-qwen1234567890'), '返回状态只给掩码')
    const raw = readFileSync(join(home, '.qwen', '.env'), 'utf8')
    assert.match(raw, /# keep me/, '注释保留')
    assert.match(raw, /FOO="bar"/, '其它键保留')
    const map = parseEnvFile(raw)
    assert.equal(map.get('OPENAI_BASE_URL'), 'https://aizhs.top/v1')
    assert.equal(map.get('OPENAI_MODEL'), 'group/daily')
    assert.equal(map.get('OPENAI_API_KEY'), 'sk-qwen1234567890')
    const settings0 = JSON.parse(readFileSync(join(home, '.qwen', 'settings.json'), 'utf8'))
    assert.equal(settings0.model.name, 'group/daily')
    assert.equal(settings0.security.auth.selectedType, 'openai')
    assert.equal(settings0.env.MAGPIE_QWEN_API_KEY, 'sk-qwen1234567890')
    const qwenEntry = settings0.modelProviders.openai.find(
      (e) => e.envKey === 'MAGPIE_QWEN_API_KEY',
    )
    assert.equal(qwenEntry.id, 'group/daily')
    assert.equal(qwenEntry.baseUrl, 'https://aizhs.top/v1')
    assert.equal(qwenEntry.name, 'magpie/group/daily')
    const state = readAgentState('qwen-code', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-q****7890')
    const again = applyAgentConfig('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-qwen1234567890',
      model: 'group/daily',
      home,
      env: env0,
    })
    assert.equal(again.changed, false, '幂等')
    const note = applyAgentConfig('qwen-code', { fast: true, home, dryRun: true, env: env0 })
    assert.ok(
      note.notes.some((n) => n.includes('fast')),
      'fast 不写入要说明',
    )
  })
})

test('applyAgentConfig qwen-code 1.x:写 providers.magpie/models[]/裸 model 与 model.name=magpie/<id>,保留用户 provider 与手写 capabilities,清 0.x 遗留,幂等', () => {
  withTmp((home) => {
    mkdirSync(join(home, '.qwen'), { recursive: true })
    const initial = {
      providers: {
        'user-prov': {
          baseUrl: 'https://user.example/v1',
          apiKey: 'sk-user-keep',
          model: 'u1',
          models: [{ model: 'u1', displayName: 'User One' }],
        },
        magpie: {
          baseUrl: 'https://old.example/v1',
          apiKey: 'sk-old-key',
          model: 'old',
          models: [
            {
              model: 'group/daily',
              displayName: 'My Daily',
              contextWindow: 128000,
              capabilities: {
                vision: true,
                thinking: {
                  modes: ['enabled'],
                  supportsEffort: true,
                  supportedEffortLevels: ['low', 'high'],
                },
              },
            },
          ],
        },
      },
      model: { name: 'user-prov/u1', baseUrl: 'https://old.example/v1' },
      modelProviders: {
        openai: [
          { id: 'u1', name: 'U1', baseUrl: 'https://user.example/v1', envKey: 'USER_KEY' },
          {
            id: 'group/daily',
            name: 'magpie/group/daily',
            baseUrl: 'http://old/v1',
            envKey: 'MAGPIE_QWEN_API_KEY',
          },
        ],
      },
      env: { MAGPIE_QWEN_API_KEY: 'sk-qwen-v1-123456', OTHER: 'keep' },
      security: { auth: { selectedType: 'qwen-oauth', extra: true } },
    }
    writeFileSync(
      join(home, '.qwen', 'settings.json'),
      JSON.stringify(initial, null, 2) + '\n',
      'utf8',
    )
    const env1 = { ...process.env, IHUI_QWEN_CLI_VERSION: '1.2.3' }
    const res = applyAgentConfig('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-qwen-v1-123456',
      model: 'group/daily',
      home,
      env: env1,
    })
    assert.equal(res.changed, true)
    assert.equal(res.path, join(home, '.qwen', 'settings.json'))
    assert.ok(!JSON.stringify(res).includes('sk-qwen-v1-123456'), '返回状态只给掩码')
    const saved = JSON.parse(readFileSync(join(home, '.qwen', 'settings.json'), 'utf8'))
    assert.deepEqual(
      saved.providers['user-prov'],
      initial.providers['user-prov'],
      '用户 provider 原样保留',
    )
    const mp = saved.providers.magpie
    assert.equal(mp.baseUrl, 'https://aizhs.top/v1')
    assert.equal(mp.apiKey, 'sk-qwen-v1-123456')
    assert.equal(mp.model, 'group/daily', 'provider 默认模型为裸 wire id')
    const entry = mp.models.find((m) => m.model === 'group/daily')
    assert.equal(entry.displayName, 'My Daily', '手写显示名保留')
    assert.equal(entry.contextWindow, 128000)
    assert.deepEqual(
      entry.capabilities,
      initial.providers.magpie.models[0].capabilities,
      '手写 capabilities 保留',
    )
    assert.equal(saved.model.name, 'magpie/group/daily', 'model.name 带 magpie/ 前缀')
    assert.equal('baseUrl' in saved.model, false, '1.x 清掉 0.x 的 model.baseUrl')
    assert.equal(saved.security.auth.selectedType, 'openai')
    assert.equal(saved.security.auth.extra, true, 'security 其它键保留')
    assert.deepEqual(
      saved.modelProviders.openai.map((e) => e.id),
      ['u1'],
      '仅清 magpie 自身 0.x 条目',
    )
    assert.equal('MAGPIE_QWEN_API_KEY' in saved.env, false, '清 magpie 自身 env 键')
    assert.equal(saved.env.OTHER, 'keep')
    const state = readAgentState('qwen-code', { home, env: env1 })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-q****3456')
    const stateAuto = readAgentState('qwen-code', { home })
    assert.equal(stateAuto.model, 'group/daily', '无法获知 CLI 版本时按文件 providers 字段判 1.x')
    const again = applyAgentConfig('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-qwen-v1-123456',
      model: 'group/daily',
      home,
      env: env1,
    })
    assert.equal(again.changed, false, '幂等')
    const dry = applyAgentConfig('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-qwen-v1-123456',
      model: 'group/fast',
      home,
      env: env1,
      dryRun: true,
    })
    assert.equal(dry.changed, true)
    assert.equal(dry.after.model, 'group/fast')
    const still = JSON.parse(readFileSync(join(home, '.qwen', 'settings.json'), 'utf8'))
    assert.equal(still.model.name, 'magpie/group/daily', 'dry-run 不写盘')
  })
})

test('CLI import:把本机已有 Agent 配置导入 Profile(根地址还原/合并/单来源/dry-run/错误码),Key 不泄露', () => {
  withTmp((home) => {
    mkdirSync(join(home, '.claude'), { recursive: true })
    writeFileSync(
      join(home, '.claude', 'settings.json'),
      JSON.stringify({
        model: 'group/daily',
        env: {
          ANTHROPIC_BASE_URL: 'https://aizhs.top/v1/anthropic',
          ANTHROPIC_API_KEY: 'sk-import1234567890',
          ANTHROPIC_CUSTOM_HEADERS: 'X-IHUI-Fast-Mode: 1',
          ANTHROPIC_DEFAULT_OPUS_MODEL: 'opus-x',
        },
      }),
      'utf8',
    )
    mkdirSync(join(home, '.qwen'), { recursive: true })
    writeFileSync(
      join(home, '.qwen', '.env'),
      'OPENAI_BASE_URL="https://aizhs.top/v1"\nOPENAI_MODEL="group/cheap"\nOPENAI_API_KEY="sk-import1234567890"\n',
      'utf8',
    )
    const dry = runCli(home, ['import', 'dry', '--from', 'claude-code', '--dry-run', '--json'])
    assert.equal(dry.status, 0, dry.stderr)
    assert.ok(!dry.stdout.includes('sk-import1234567890'), '预演不得泄露完整 Key')
    assert.equal(existsSync(join(home, '.ihui-relay', 'profiles.json')), false, 'dry-run 不落盘')
    const r = runCli(home, ['import', 'snap', '--json'])
    assert.equal(r.status, 0, r.stderr)
    assert.ok(!r.stdout.includes('sk-import1234567890'), '输出不得泄露完整 Key')
    const out = JSON.parse(r.stdout)
    assert.equal(
      out.profile.gatewayBaseUrl,
      'https://aizhs.top',
      'Claude 的 /v1/anthropic 后缀已还原',
    )
    assert.equal(out.profile.models['claude-code'], 'group/daily')
    assert.equal(out.profile.models['qwen-code'], 'group/cheap')
    assert.equal(out.profile.fast, true)
    assert.equal(out.profile.tiers.opus, 'opus-x')
    assert.deepEqual(out.sources, ['claude-code', 'qwen-code'])
    const store = JSON.parse(readFileSync(join(home, '.ihui-relay', 'profiles.json'), 'utf8'))
    assert.equal(store.profiles.snap.gatewayBaseUrl, 'https://aizhs.top')
    assert.equal(store.profiles.snap.apiKey, 'sk-import1234567890', 'Key 完整存进 profile')
    const one = runCli(home, ['import', 'qwen-only', '--from', 'qwen-code', '--json'])
    assert.equal(one.status, 0, one.stderr)
    const oneOut = JSON.parse(one.stdout)
    assert.deepEqual(oneOut.sources, ['qwen-code'])
    assert.equal(oneOut.profile.gatewayBaseUrl, 'https://aizhs.top', 'Qwen 的 /v1 后缀已还原')
    assert.equal(oneOut.profile.models['qwen-code'], 'group/cheap')
    const none = runCli(home, ['import', 'x', '--from', 'codex'])
    assert.equal(none.status, 1, '没有可导入配置应失败')
    const bad = runCli(home, ['import', 'x', '--from', 'nope'])
    assert.equal(bad.status, 2, '未知 Agent 退出码 2')
  })
})

test('buildLaunchEnv / CLI launch:gemini-cli 与 qwen-code 也能用环境变量免写配置启动', () => {
  withTmp((home) => {
    const gem = buildLaunchEnv('gemini-cli', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-gem1234567890',
      model: 'gemini-m',
    })
    assert.deepEqual(gem.set, {
      GEMINI_API_KEY: 'sk-gem1234567890',
      GOOGLE_GEMINI_BASE_URL: 'https://aizhs.top',
      GEMINI_MODEL: 'gemini-m',
    })
    const qwen = buildLaunchEnv('qwen-code', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-q1234567890',
      model: 'group/daily',
    })
    assert.deepEqual(qwen.set, {
      OPENAI_API_KEY: 'sk-q1234567890',
      OPENAI_BASE_URL: 'https://aizhs.top/v1',
      OPENAI_MODEL: 'group/daily',
    })
    const dry = runCli(home, [
      'launch',
      'qwen-code',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-qwen-launch-123456',
      '--model',
      'group/daily',
      '--opus',
      'x',
      '--dry-run',
      '--json',
    ])
    assert.equal(dry.status, 0, dry.stderr)
    assert.ok(!dry.stdout.includes('sk-qwen-launch-123456'), '预演不得泄露完整 Key')
    const out = JSON.parse(dry.stdout)
    assert.equal(out.agent, 'qwen-code')
    assert.equal(out.binary, 'qwen')
    assert.equal(out.envPreview.OPENAI_BASE_URL, 'https://aizhs.top/v1')
    assert.equal(out.envPreview.OPENAI_MODEL, 'group/daily')
    assert.ok(
      out.notes.some((n) => n.includes('分级模型')),
      '分级模型被忽略要说明',
    )
    assert.equal(existsSync(join(home, '.qwen', '.env')), false, 'launch 不写配置')
    const probe = join(home, 'probe-q.mjs')
    writeFileSync(
      probe,
      'process.stdout.write(JSON.stringify({ base: process.env.OPENAI_BASE_URL, key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL, argv: process.argv.slice(2) }))',
      'utf8',
    )
    const real = runCli(
      home,
      [
        'launch',
        'qwen-code',
        '--base',
        'https://aizhs.top',
        '--key',
        'sk-qwen-launch-123456',
        '--model',
        'group/daily',
        '--',
        probe,
        '-p',
      ],
      { IHUI_QWEN_BIN: 'node' },
    )
    assert.equal(real.status, 0, real.stderr)
    const q = JSON.parse(real.stdout)
    assert.equal(q.base, 'https://aizhs.top/v1')
    assert.equal(q.key, 'sk-qwen-launch-123456')
    assert.equal(q.model, 'group/daily')
    assert.deepEqual(q.argv, ['-p'])
    const gemDry = runCli(home, [
      'launch',
      'gemini-cli',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-gem-launch-123456',
      '--model',
      'gemini-m',
      '--json',
    ])
    assert.equal(gemDry.status, 0, gemDry.stderr)
    const g = JSON.parse(gemDry.stdout)
    assert.equal(g.binary, 'gemini')
    assert.equal(g.envPreview.GEMINI_API_KEY, 'sk-g****3456')
    assert.equal(g.envPreview.GOOGLE_GEMINI_BASE_URL, 'https://aizhs.top')
    assert.equal(g.envPreview.GEMINI_MODEL, 'gemini-m')
    assert.ok(!gemDry.stdout.includes('sk-gem-launch-123456'))
  })
})

test('applyAgentConfig kimi-cli:手术式写 ~/.kimi/config.toml,保留注释与原段落,带点模型名按其引号段落定位', () => {
  withTmp((home) => {
    mkdirSync(join(home, '.kimi'), { recursive: true })
    writeFileSync(
      join(home, '.kimi', 'config.toml'),
      '# my kimi\n[loop_control]\nmax_steps_per_turn = 500\n',
      'utf8',
    )
    const res = applyAgentConfig('kimi-cli', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-kimi1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(!JSON.stringify(res).includes('sk-kimi1234567890'), '返回状态只给掩码')
    const raw = readFileSync(join(home, '.kimi', 'config.toml'), 'utf8')
    assert.match(raw, /# my kimi/, '注释保留')
    assert.match(raw, /\[loop_control\][\s\S]*max_steps_per_turn = 500/, '原段落保留')
    assert.equal(getTomlValue(raw, '', 'default_model'), 'group/daily')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'type'), 'openai_legacy')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'api_key'), 'sk-kimi1234567890')
    assert.equal(getTomlValue(raw, 'models."group/daily"', 'provider'), 'ihui')
    assert.equal(getTomlValue(raw, 'models."group/daily"', 'model'), 'group/daily')
    assert.equal(getTomlValue(raw, 'models."group/daily"', 'max_context_size'), 262144)
    const state = readAgentState('kimi-cli', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-k****7890')
    const again = applyAgentConfig('kimi-cli', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-kimi1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(again.changed, false, '幂等')
    const dotted = applyAgentConfig('kimi-cli', { model: 'openai/gpt-4.1', home })
    assert.equal(dotted.changed, true)
    const raw2 = readFileSync(join(home, '.kimi', 'config.toml'), 'utf8')
    assert.equal(getTomlValue(raw2, 'models."openai/gpt-4.1"', 'provider'), 'ihui')
    assert.equal(getTomlValue(raw2, '', 'default_model'), 'openai/gpt-4.1')
    assert.equal(
      getTomlValue(raw2, 'providers.ihui', 'base_url'),
      'https://aizhs.top/v1',
      '旧段落未被破坏',
    )
    const note = applyAgentConfig('kimi-cli', { fast: true, home, dryRun: true })
    assert.ok(
      note.notes.some((n) => n.includes('fast')),
      'fast 不写入要说明',
    )
  })
})

test('模型选择器:filterGatewayModels 大小写不敏感子串过滤;groupGatewayModels 按第一个斜杠前缀分组', () => {
  const models = [
    { id: 'group/daily' },
    { id: 'auto/gpt-4o' },
    { id: 'gpt-4o' },
    { id: 'anthropic/claude-sonnet-4' },
  ]
  assert.deepEqual(
    filterGatewayModels(models, 'GPT').map((m) => m.id),
    ['auto/gpt-4o', 'gpt-4o'],
  )
  assert.deepEqual(
    filterGatewayModels(models, '  ').map((m) => m.id),
    models.map((m) => m.id),
    '空关键词原样返回',
  )
  assert.deepEqual(filterGatewayModels(models, 'nomatch'), [])
  assert.deepEqual(
    groupGatewayModels(models).map((g) => [g.group, g.models.map((m) => m.id)]),
    [
      ['group', ['group/daily']],
      ['auto', ['auto/gpt-4o']],
      ['其他', ['gpt-4o']],
      ['anthropic', ['anthropic/claude-sonnet-4']],
    ],
    '保持首次出现顺序,无前缀归其他',
  )
})

test('doctor:诊断 Profile 完整性与 Agent 配置漂移(只读,不回显 Key;有错误级问题退出码 1)', () => {
  withTmp((home) => {
    upsertProfile(
      'prod',
      {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-doctor-1234567890',
        models: { 'claude-code': 'group/daily' },
      },
      { home },
    )
    useProfile('prod', { home })
    const clean = diagnoseLocalConfig({ home })
    assert.equal(clean.ok, true)
    assert.equal(clean.findings.length, 0, JSON.stringify(clean.findings))
    assert.equal(clean.activeProfile, 'prod')
    assert.ok(!JSON.stringify(clean).includes('sk-doctor-1234567890'), '不回显完整 Key')
    assert.ok(formatDoctorLines(clean).some((l) => l.includes('检查通过')))

    applyAgentConfig('claude-code', {
      gatewayBaseUrl: 'https://other.example',
      model: 'gpt-other',
      home,
    })
    const drifted = diagnoseLocalConfig({ home })
    const codes = drifted.findings.map((f) => f.code)
    assert.ok(codes.includes('agent-base-drift'))
    assert.ok(codes.includes('agent-model-drift'))
    assert.equal(drifted.ok, true, '漂移只是提醒不阻断')
    assert.ok(formatDoctorLines(drifted).some((l) => l.includes('agent-base-drift')))

    const { store } = loadProfileStore({ home })
    store.active = 'ghost'
    saveProfileStore(store, { home })
    writeFileSync(join(home, '.claude', 'settings.json'), '{bad json', 'utf8')
    const broken = diagnoseLocalConfig({ home })
    assert.equal(broken.ok, false)
    assert.ok(broken.findings.some((f) => f.code === 'active-missing' && f.level === 'error'))
    assert.ok(
      broken.findings.some((f) => f.code === 'agent-parse-error' && f.agent === 'claude-code'),
    )
    const cli = runCli(home, ['doctor', '--json'])
    assert.equal(cli.status, 1, '有错误级问题时退出码 1')
    const parsed = JSON.parse(cli.stdout)
    assert.equal(parsed.ok, false)
    const cliText = runCli(home, ['doctor'])
    assert.equal(cliText.status, 1)
    assert.match(cliText.stdout, /检查未通过/)
  })
})

test('doctor --online:检查网关连通/认证/模型是否在售(本地假网关)', async () => {
  const server = createServer((req, res) => {
    if (req.url === '/v1/models' && req.headers.authorization === 'Bearer sk-online-1234567890') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ object: 'list', data: [{ id: 'group/daily' }, { id: 'gpt-4o' }] }))
    } else {
      res.writeHead(401, { 'content-type': 'application/json' })
      res.end('{"error":"unauthorized"}')
    }
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const home = mkdtempSync(join(tmpdir(), 'ihui-agent-online-'))
  try {
    upsertProfile(
      'live',
      {
        gatewayBaseUrl: base,
        apiKey: 'sk-online-1234567890',
        models: { 'claude-code': 'group/daily' },
      },
      { home },
    )
    useProfile('live', { home })
    assert.deepEqual(await runOnlineChecks({ home }), [], '网关可达、Key 正确、模型在售 => 无发现')
    const baseReport = diagnoseLocalConfig({ home })
    assert.equal(appendFindings(baseReport, await runOnlineChecks({ home })).ok, true)

    upsertProfile('live', { models: { 'claude-code': 'missing/route' } }, { home })
    const missing = await runOnlineChecks({ home })
    assert.equal(missing.length, 1)
    assert.equal(missing[0].code, 'gateway-model-missing')
    assert.equal(missing[0].level, 'warn', '模型不在售只是提醒')

    upsertProfile('live', { apiKey: 'sk-wrong-000000' }, { home })
    const bad = await runOnlineChecks({ home })
    assert.equal(bad[0].code, 'gateway-auth-failed')
    assert.equal(bad[0].level, 'error')
    assert.equal(appendFindings(baseReport, bad).ok, false, '认证失败判 error')
  } finally {
    rmSync(home, { recursive: true, force: true })
    await new Promise((r) => server.close(r))
  }

  const home2 = mkdtempSync(join(tmpdir(), 'ihui-agent-online-'))
  try {
    upsertProfile('down', { gatewayBaseUrl: base, apiKey: 'sk-x' }, { home: home2 })
    useProfile('down', { home: home2 })
    const down = await runOnlineChecks({ home: home2 })
    assert.equal(down[0].code, 'gateway-unreachable', '网关关闭后报不可达')
    assert.equal(down[0].level, 'error')
    // CLI 接受 --online 参数(无 active profile 时自动跳过在线检查)
    const cli = runCli(mkdtempSync(join(tmpdir(), 'ihui-agent-online-empty-')), [
      'doctor',
      '--online',
      '--json',
    ])
    assert.equal(cli.status, 0, cli.stderr)
  } finally {
    rmSync(home2, { recursive: true, force: true })
  }
})

test('applyAgentConfig crush:手术式写 ~/.config/crush/crush.json,保留其它 provider,支持 fast 头与顶层 large/small', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'crush')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'crush.json')
    writeFileSync(
      cfg,
      `${JSON.stringify(
        {
          $schema: 'https://charm.land/crush.json',
          providers: {
            other: { type: 'openai-compat', base_url: 'https://other/v1', api_key: 'sk-other' },
          },
          options: { disable_default_providers: true },
        },
        null,
        2,
      )}\n`,
      'utf8',
    )
    const res = applyAgentConfig('crush', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-crush1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(!JSON.stringify(res).includes('sk-crush1234567890'), '返回状态只给掩码')
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(parsed.providers.ihui.type, 'openai-compat')
    assert.equal(parsed.providers.ihui.base_url, 'https://aizhs.top/v1')
    assert.equal(parsed.providers.ihui.api_key, 'sk-crush1234567890')
    assert.equal(parsed.providers.ihui.extra_headers['X-IHUI-Fast-Mode'], '1')
    assert.deepEqual(parsed.providers.ihui.models[0], { id: 'group/daily', name: 'group/daily' })
    assert.deepEqual(parsed.models.large, { provider: 'ihui', model: 'group/daily' })
    assert.deepEqual(parsed.models.small, { provider: 'ihui', model: 'group/daily' })
    assert.equal(parsed.providers.other.api_key, 'sk-other', '其它 provider 保留')
    assert.deepEqual(parsed.options, { disable_default_providers: true })
    const state = readAgentState('crush', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-c****7890')
    assert.equal(state.fast, true)
    const again = applyAgentConfig('crush', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-crush1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(again.changed, false, '幂等')
    const off = applyAgentConfig('crush', { fast: false, home })
    assert.equal(off.changed, true)
    const after = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(after.providers.ihui.extra_headers, undefined)
    assert.equal(readAgentState('crush', { home }).fast, false)
    assert.equal(after.providers.other.api_key, 'sk-other', '关闭 fast 不影响其它 provider')
  })
})

test('profile rename:改名保留内容与 active 标记,重名/不存在/非法名报错', () => {
  withTmp((home) => {
    upsertProfile(
      'old',
      {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-rename-1234567890',
        models: { 'claude-code': 'group/daily' },
      },
      { home },
    )
    useProfile('old', { home })
    const renamed = renameProfile('old', 'new-name', { home })
    assert.equal(renamed.name, 'new-name')
    assert.equal(renamed.active, true)
    assert.equal(renamed.gatewayBaseUrl, 'https://aizhs.top')
    assert.equal(loadProfileStore({ home }).store.active, 'new-name')
    assert.equal(getProfile('old', { home }), null)
    assert.throws(() => renameProfile('missing', 'x', { home }), /不存在/)
    upsertProfile('other', { gatewayBaseUrl: 'https://aizhs.top' }, { home })
    assert.throws(() => renameProfile('new-name', 'other', { home }), /已存在/)
    assert.throws(() => renameProfile('new-name', 'bad name', { home }), /profile 名/)
    const cli = runCli(home, ['profile', 'rename', 'other', 'third'])
    assert.equal(cli.status, 0, cli.stderr)
    assert.match(cli.stdout, /已把 profile「other」改名为「third」/)
  })
})

test('applyAgentConfig aider:手术式写 ~/.aider.conf.yml,保留注释/weak-model/行尾注释,幂等', () => {
  withTmp((home) => {
    writeFileSync(
      join(home, '.aider.conf.yml'),
      '# my aider\nmodel: openai/old-model # 旧模型\nweak-model: openai/gpt-4o-mini\nopenai-api-base: https://old.example/v1\n',
      'utf8',
    )
    const res = applyAgentConfig('aider', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-aider1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(
      res.notes.some((n) => n.includes('fast')),
      'fast 不写入要说明',
    )
    const raw = readFileSync(join(home, '.aider.conf.yml'), 'utf8')
    assert.match(raw, /^# my aider$/m, '注释保留')
    assert.match(raw, /^weak-model: openai\/gpt-4o-mini$/m, '无关键保留')
    assert.match(
      raw,
      /^model: "openai\/group\/daily" # 旧模型$/m,
      '模型写 openai/ 前缀且保留行尾注释',
    )
    assert.equal(getYamlScalar(raw, 'openai-api-base'), 'https://aizhs.top/v1')
    assert.equal(getYamlScalar(raw, 'openai-api-key'), 'sk-aider1234567890')
    const state = readAgentState('aider', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-a****7890')
    const again = applyAgentConfig('aider', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-aider1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(again.changed, false, '幂等')
  })
})

test('applyAgentConfig zed:写 language_models.openai_compatible.ihui,保留 theme 与其它 provider,Key 不落盘', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'zed')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(
      cfg,
      `${JSON.stringify({ theme: 'One Dark', language_models: { openai: { api_url: 'https://api.openai.com/v1' } } }, null, 2)}\n`,
      'utf8',
    )
    const res = applyAgentConfig('zed', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-zed1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(
      res.notes.some((n) => n.includes('IHUI_API_KEY')),
      'Key 不落盘要说明',
    )
    assert.ok(
      res.notes.some((n) => n.includes('fast')),
      'fast 不写入要说明',
    )
    const raw = readFileSync(cfg, 'utf8')
    assert.ok(!raw.includes('sk-zed1234567890'), 'Key 不写进 settings.json')
    const parsed = JSON.parse(raw)
    assert.equal(parsed.theme, 'One Dark')
    assert.equal(
      parsed.language_models.openai.api_url,
      'https://api.openai.com/v1',
      '其它 provider 保留',
    )
    assert.equal(parsed.language_models.openai_compatible.ihui.api_url, 'https://aizhs.top/v1')
    assert.deepEqual(parsed.language_models.openai_compatible.ihui.available_models[0], {
      name: 'group/daily',
      display_name: 'group/daily',
      max_tokens: 128000,
    })
    const state = readAgentState('zed', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, null)
    const again = applyAgentConfig('zed', {
      gatewayBaseUrl: 'https://aizhs.top',
      model: 'group/daily',
      home,
    })
    assert.equal(again.changed, false, '幂等')
    const more = applyAgentConfig('zed', { model: 'group/cheap', home })
    assert.equal(more.changed, true)
    const list = JSON.parse(readFileSync(cfg, 'utf8')).language_models.openai_compatible.ihui
      .available_models
    assert.deepEqual(
      list.map((m) => m.name),
      ['group/daily', 'group/cheap'],
      '新增模型保留已有模型',
    )
    assert.equal(readAgentState('zed', { home }).model, 'group/daily', '首个模型仍作为默认读回')
  })
})

test('applyAgentConfig goose:写 config.yaml,保留缩进块/extensions 与注释,fast 头增删不碰其它头,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'goose')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yaml')
    writeFileSync(
      cfg,
      '# goose config\nGOOSE_MODE: auto\nextensions:\n  developer:\n    enabled: true\n    type: builtin\nOPENAI_CUSTOM_HEADERS: "X-Trace=abc"\n',
      'utf8',
    )
    const res = applyAgentConfig('goose', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-goose1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(
      res.notes.some((n) => n.includes('OPENAI_API_KEY')),
      'Key 可能被 Goose 忽略要提示',
    )
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# goose config$/m)
    assert.match(
      raw,
      /^extensions:\n  developer:\n    enabled: true\n    type: builtin$/m,
      '缩进块保留',
    )
    assert.equal(getYamlScalar(raw, 'GOOSE_PROVIDER'), 'openai')
    assert.equal(getYamlScalar(raw, 'GOOSE_MODEL'), 'group/daily')
    assert.equal(getYamlScalar(raw, 'OPENAI_HOST'), 'https://aizhs.top')
    assert.equal(getYamlScalar(raw, 'OPENAI_BASE_PATH'), '/v1/chat/completions')
    assert.equal(getYamlScalar(raw, 'OPENAI_API_KEY'), 'sk-goose1234567890')
    assert.equal(getYamlScalar(raw, 'OPENAI_CUSTOM_HEADERS'), 'X-Trace=abc,X-IHUI-Fast-Mode=1')
    const state = readAgentState('goose', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-g****7890')
    assert.equal(state.fast, true)
    assert.equal(
      applyAgentConfig('goose', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-goose1234567890',
        model: 'group/daily',
        fast: true,
        home,
      }).changed,
      false,
      '幂等',
    )
    const off = applyAgentConfig('goose', { fast: false, home })
    assert.equal(off.changed, true)
    assert.equal(
      getYamlScalar(readFileSync(cfg, 'utf8'), 'OPENAI_CUSTOM_HEADERS'),
      'X-Trace=abc',
      '关闭 fast 只删自己的头',
    )
    assert.equal(readAgentState('goose', { home }).fast, false)
    const offAgain = applyAgentConfig('goose', { fast: false, home })
    assert.equal(offAgain.changed, false, '已无 fast 头时再关幂等')
    // 只有自己的头时关闭 fast 应删掉整行
    writeFileSync(
      cfg,
      `${readFileSync(cfg, 'utf8').replace(/^OPENAI_CUSTOM_HEADERS:.*\n/m, '')}OPENAI_CUSTOM_HEADERS: "X-IHUI-Fast-Mode=1"\n`,
      'utf8',
    )
    assert.equal(readAgentState('goose', { home }).fast, true)
    applyAgentConfig('goose', { fast: false, home })
    assert.equal(getYamlScalar(readFileSync(cfg, 'utf8'), 'OPENAI_CUSTOM_HEADERS'), null)
  })
})

test('applyAgentConfig cline:globalState.json + secrets.json 分写且保留其它字段,Key 只在 secrets,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.cline', 'data')
    mkdirSync(dir, { recursive: true })
    const gs = join(dir, 'globalState.json')
    const sec = join(dir, 'secrets.json')
    writeFileSync(
      gs,
      `${JSON.stringify({ telemetrySetting: 'disabled', apiProvider: 'anthropic' }, null, 2)}\n`,
      'utf8',
    )
    writeFileSync(sec, `${JSON.stringify({ anthropicApiKey: 'sk-ant-keep' }, null, 2)}\n`, 'utf8')
    const res = applyAgentConfig('cline', {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-cline1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const g = JSON.parse(readFileSync(gs, 'utf8'))
    const s = JSON.parse(readFileSync(sec, 'utf8'))
    assert.equal(g.telemetrySetting, 'disabled', '其它设置保留')
    assert.equal(g.apiProvider, 'openai')
    assert.equal(g.openAiBaseUrl, 'https://aizhs.top/v1')
    assert.equal(g.openAiModelId, 'group/daily')
    assert.equal(s.openAiApiKey, 'sk-cline1234567890')
    assert.equal(s.anthropicApiKey, 'sk-ant-keep', '其它 Key 保留')
    assert.ok(!readFileSync(gs, 'utf8').includes('sk-cline'), 'Key 不写 globalState')
    const state = readAgentState('cline', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-c****7890')
    assert.equal(
      applyAgentConfig('cline', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-cline1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
  })
})

test('applyAgentConfig copilot-cli:providers.json + settings.json 分写,保留其它 provider/模型,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.copilot')
    mkdirSync(dir, { recursive: true })
    const pv = join(dir, 'providers.json')
    const st = join(dir, 'settings.json')
    writeFileSync(
      pv,
      `${JSON.stringify(
        {
          providers: [
            {
              name: 'other',
              type: 'openai',
              wireApi: 'completions',
              baseUrl: 'https://other.example/v1',
              apiKey: 'sk-other',
            },
          ],
          models: [{ id: 'keep-model', provider: 'other' }],
        },
        null,
        2,
      )}\n`,
      'utf8',
    )
    writeFileSync(st, `${JSON.stringify({ banner: 'never' }, null, 2)}\n`, 'utf8')
    const res = applyAgentConfig('copilot-cli', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-copilot1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const parsedP = JSON.parse(readFileSync(pv, 'utf8'))
    const parsedS = JSON.parse(readFileSync(st, 'utf8'))
    assert.equal(parsedP.providers.length, 2, '其它 provider 保留')
    assert.equal(parsedP.providers[0].name, 'other')
    assert.deepEqual(parsedP.providers[1], {
      name: 'ihui',
      type: 'openai',
      wireApi: 'completions',
      baseUrl: 'https://aizhs.top/v1',
      apiKey: 'sk-copilot1234567890',
    })
    assert.deepEqual(parsedP.models, [
      { id: 'keep-model', provider: 'other' },
      { id: 'group/daily', provider: 'ihui' },
    ])
    assert.equal(parsedS.banner, 'never', 'settings 其它字段保留')
    assert.equal(parsedS.model, 'ihui/group/daily')
    const state = readAgentState('copilot-cli', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-c****7890')
    assert.equal(
      applyAgentConfig('copilot-cli', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-copilot1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
  })
})

test('applyAgentConfig hermes:写 model 嵌套段,保留 platforms 等其它顶层块与注释,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.hermes')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yaml')
    writeFileSync(
      cfg,
      '# hermes config\nmodel:\n  default: old-model\n  provider: openrouter\nplatforms:\n  telegram:\n    enabled: true\n    token: "TG"\n',
      'utf8',
    )
    const res = applyAgentConfig('hermes', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-hermes1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(res.changed, true)
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# hermes config$/m)
    assert.match(
      raw,
      /^platforms:\n  telegram:\n    enabled: true\n    token: "TG"$/m,
      'platforms 块保留',
    )
    assert.equal(getYamlMappingScalar(raw, 'model', 'provider'), 'custom')
    assert.equal(getYamlMappingScalar(raw, 'model', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getYamlMappingScalar(raw, 'model', 'api_mode'), 'chat_completions')
    assert.equal(getYamlMappingScalar(raw, 'model', 'default'), 'group/daily')
    assert.equal(getYamlMappingScalar(raw, 'model', 'api_key'), 'sk-hermes1234567890')
    const state = readAgentState('hermes', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-h****7890')
    assert.equal(
      applyAgentConfig('hermes', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-hermes1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
    // 没有 model 段时新建
    const fresh = join(home, '.hermes', 'fresh.yaml')
    writeFileSync(fresh, 'platforms:\n  cli: true\n', 'utf8')
    const rawFresh = readFileSync(fresh, 'utf8')
    const added = setYamlMappingScalar(rawFresh, 'model', 'provider', 'custom')
    assert.match(added, /^platforms:\n  cli: true$/m)
    assert.equal(getYamlMappingScalar(added, 'model', 'provider'), 'custom')
  })
})

test('applyAgentConfig zcode:保留其它 provider 与 modelConfigRules,写 access/api/personalModelIds/defaultModelSelection,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.zcode', 'v2')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'provider_config.json')
    writeFileSync(
      cfg,
      `${JSON.stringify(
        {
          schemaVersion: 1,
          config: {
            providerConfigRules: {
              providerRules: [
                {
                  providerId: 'other',
                  providerName: 'Other',
                  config: {
                    access: { type: 'api-key', apiKey: 'sk-other' },
                    api: { type: 'openai-chat-completions', baseUrl: 'https://o/v1' },
                    personalModelIds: ['m1'],
                  },
                },
              ],
            },
            modelConfigRules: {
              providerModelRules: [{ keep: true }],
              manualProviderModelRules: [],
            },
            defaultModelSelection: { providerId: 'other', modelId: 'm1' },
          },
        },
        null,
        2,
      )}\n`,
      'utf8',
    )
    const res = applyAgentConfig('zcode', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-zcode1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    const rules = parsed.config.providerConfigRules.providerRules
    assert.equal(rules.length, 2, '其它 provider 保留')
    assert.equal(rules[0].providerId, 'other')
    assert.equal(rules[1].providerId, 'ihui')
    assert.equal(rules[1].providerName, 'IHUI')
    assert.deepEqual(rules[1].config.api, {
      type: 'openai-chat-completions',
      baseUrl: 'https://aizhs.top/v1',
    })
    assert.deepEqual(rules[1].config.access, { type: 'api-key', apiKey: 'sk-zcode1234567890' })
    assert.deepEqual(rules[1].config.personalModelIds, ['group/daily'])
    assert.deepEqual(parsed.config.defaultModelSelection, {
      providerId: 'ihui',
      modelId: 'group/daily',
    })
    assert.deepEqual(
      parsed.config.modelConfigRules.providerModelRules,
      [{ keep: true }],
      '已有规则保留',
    )
    const state = readAgentState('zcode', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-z****7890')
    assert.equal(
      applyAgentConfig('zcode', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-zcode1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
    const more = applyAgentConfig('zcode', { model: 'group/cheap', home })
    assert.equal(more.changed, true)
    const updated = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.deepEqual(updated.config.providerConfigRules.providerRules[1].config.personalModelIds, [
      'group/daily',
      'group/cheap',
    ])
    assert.equal(updated.config.defaultModelSelection.modelId, 'group/cheap')
  })
})

test('applyAgentConfig kimi-code:写 config.toml 的 default_model/models."ihui/模型"/providers.ihui,清 api_key_env,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.kimi-code')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(
      cfg,
      '# kimi code\ndefault_model = "old/model"\n\n[providers.ihui]\ntype = "openai"\nbase_url = "https://old/v1"\napi_key_env = "OLD_KEY"\n',
      'utf8',
    )
    const res = applyAgentConfig('kimi-code', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-kimicode1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(res.changed, true)
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# kimi code$/m)
    assert.equal(getTomlValue(raw, '', 'default_model'), 'ihui/group/daily')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'type'), 'openai')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'api_key'), 'sk-kimicode1234567890')
    assert.equal(
      getTomlValue(raw, 'providers.ihui', 'api_key_env'),
      undefined,
      'api_key 与 api_key_env 只能留一个',
    )
    const section = 'models."ihui/group/daily"'
    assert.equal(getTomlValue(raw, section, 'provider'), 'ihui')
    assert.equal(getTomlValue(raw, section, 'model'), 'group/daily')
    assert.equal(getTomlValue(raw, section, 'max_context_size'), 262144)
    const state = readAgentState('kimi-code', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.apiKeyMasked, 'sk-k****7890')
    assert.equal(
      applyAgentConfig('kimi-code', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-kimicode1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
  })
})

test('applyAgentConfig codebuddy/workbuddy:models.json 写完整 chat/completions 地址,availableModels 选中新模型,保留其它模型,幂等', () => {
  for (const [agentId, dirName] of [
    ['codebuddy', '.codebuddy'],
    ['workbuddy', '.workbuddy'],
  ]) {
    withTmp((home) => {
      const dir = join(home, dirName)
      mkdirSync(dir, { recursive: true })
      const cfg = join(dir, 'models.json')
      writeFileSync(
        cfg,
        `${JSON.stringify(
          {
            models: [
              {
                id: 'other-model',
                name: 'Other',
                vendor: 'OpenAI',
                url: 'https://other/v1/chat/completions',
                apiKey: 'sk-other',
              },
            ],
            availableModels: ['other-model'],
            extraFlag: true,
          },
          null,
          2,
        )}\n`,
        'utf8',
      )
      const res = applyAgentConfig(agentId, {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: `sk-${agentId}1234567890`,
        model: 'group/daily',
        fast: true,
        home,
      })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('fast')))
      const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
      assert.equal(parsed.extraFlag, true, '顶层其它字段保留')
      assert.equal(parsed.models.length, 2, '其它模型保留')
      const mine = parsed.models.find((m) => m.id === 'group/daily')
      assert.equal(mine.url, 'https://aizhs.top/v1/chat/completions')
      assert.equal(mine.apiKey, `sk-${agentId}1234567890`)
      assert.equal(mine.supportsToolCall, true)
      assert.deepEqual(parsed.availableModels, ['other-model', 'group/daily'])
      const state = readAgentState(agentId, { home })
      assert.equal(state.model, 'other-model', 'availableModels[0] 为首选模型')
      assert.equal(state.baseUrl, 'https://other/v1')
      assert.equal(
        applyAgentConfig(agentId, {
          gatewayBaseUrl: 'https://aizhs.top',
          apiKey: `sk-${agentId}1234567890`,
          model: 'group/daily',
          home,
        }).changed,
        false,
        '幂等',
      )
    })
  }
})

test('applyAgentConfig workbuddy-ai:复用 models.json 单实现,路径切到 ~/.workbuddy-ai', () => {
  withTmp((home) => {
    const res = applyAgentConfig('workbuddy-ai', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-wbai1234567890',
      model: 'group/daily',
      home,
    })
    assert.equal(res.changed, true)
    const cfg = join(home, '.workbuddy-ai', 'models.json')
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(parsed.models[0].id, 'group/daily')
    assert.equal(parsed.models[0].url, 'https://aizhs.top/v1/chat/completions')
    assert.equal(
      applyAgentConfig('workbuddy-ai', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-wbai1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
  })
})

test('applyAgentConfig antigravity-cli:settings.json 写 modelProvider=gemini 与 model,保留其它字段,Key 走环境变量提示', () => {
  withTmp((home) => {
    const dir = join(home, '.gemini', 'antigravity-cli')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(cfg, JSON.stringify({ theme: 'dark', modelProvider: 'auto' }, null, 2), 'utf8')
    const res = applyAgentConfig('antigravity-cli', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-agy1234567890',
      model: 'group/daily',
      fast: true,
      home,
    })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('GEMINI_API_KEY')))
    assert.ok(res.notes.some((n) => n.includes('GOOGLE_GEMINI_BASE_URL=https://aizhs.top')))
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(parsed.theme, 'dark', '其它字段保留')
    assert.equal(parsed.modelProvider, 'gemini')
    assert.equal(parsed.model, 'group/daily')
    assert.equal(JSON.stringify(parsed).includes('sk-agy'), false, 'Key 不落盘')
    assert.equal(readAgentState('antigravity-cli', { home }).model, 'group/daily')
    assert.equal(
      applyAgentConfig('antigravity-cli', {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-agy1234567890',
        model: 'group/daily',
        home,
      }).changed,
      false,
      '幂等',
    )
  })
})

test('applyAgentConfig command-code:provider.ihui 写 baseURL/env 引用/models/headers,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.commandcode')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'providers.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        { provider: { other: { baseURL: 'https://other/v1', models: { x: {} } } } },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-cmd1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('command-code', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('IHUI_API_KEY')))
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.ok(parsed.provider.other, '其它 provider 保留')
    const mine = parsed.provider.ihui
    assert.equal(mine.baseURL, 'https://aizhs.top/v1')
    assert.equal(mine.apiKey, '$IHUI_API_KEY')
    assert.equal(JSON.stringify(mine).includes('sk-cmd'), false, '不落明文 Key')
    assert.deepEqual(Object.keys(mine.models), ['group/daily'])
    assert.equal(mine.headers['X-IHUI-Fast-Mode'], '1')
    const state = readAgentState('command-code', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'group/daily')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('command-code', { ...opts, fast: true }).changed, false, '幂等')
    const off = applyAgentConfig('command-code', { ...opts, fast: false })
    assert.equal(off.changed, true)
    assert.equal(
      JSON.parse(readFileSync(cfg, 'utf8')).provider.ihui.headers,
      undefined,
      '关闭 fast 时删净请求头',
    )
  })
})

test('applyAgentConfig droid:customModels[] 写 generic-chat-completion-api 项,selected model=custom:<模型>,保留其它项,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.factory')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          customModels: [
            { model: 'other', displayName: 'Other', provider: 'generic-chat-completion-api' },
          ],
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-droid1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('droid', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(parsed.theme, 'dark', '其它设置保留')
    assert.equal(parsed.customModels.length, 2, '其它自定义模型保留')
    const mine = parsed.customModels.find((m) => m.model === 'group/daily')
    assert.equal(mine.baseUrl, 'https://aizhs.top/v1')
    assert.equal(mine.apiKey, 'sk-droid1234567890')
    assert.equal(mine.provider, 'generic-chat-completion-api')
    assert.equal(mine.maxOutputTokens, 8192)
    assert.equal(parsed.sessionDefaultSettings.model, 'custom:group/daily')
    const state = readAgentState('droid', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('droid', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig pi:providers.ihui 写 baseUrl/api/models/headers,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.pi', 'agent')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'models.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        { providers: { other: { baseUrl: 'https://other/v1', models: [{ id: 'x' }] } } },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pi1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('pi', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(parsed.$schema, 'https://pi.dev/schemas/models.schema.json')
    assert.ok(parsed.providers.other, '其它 provider 保留')
    const mine = parsed.providers.ihui
    assert.equal(mine.baseUrl, 'https://aizhs.top/v1')
    assert.equal(mine.api, 'openai-completions')
    assert.equal(mine.apiKey, 'sk-pi1234567890')
    assert.equal(mine.models[0].id, 'group/daily')
    assert.equal(mine.headers['X-IHUI-Fast-Mode'], '1')
    const state = readAgentState('pi', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('pi', { ...opts, fast: true }).changed, false, '幂等')
    const off = applyAgentConfig('pi', { ...opts, fast: false })
    assert.equal(off.changed, true)
    assert.equal(JSON.parse(readFileSync(cfg, 'utf8')).providers.ihui.headers, undefined)
  })
})

test('applyAgentConfig minimax-code:config.yaml 写 custom_provider.ihui 深层块与 defaultModel,保留其它 provider 与顶层键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.minimax')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yaml')
    writeFileSync(
      cfg,
      [
        '# minimax user config',
        'permissionMode: auto',
        'custom_provider:',
        '  other:',
        '    name: "Other"',
        '    kind: custom',
        '    options:',
        '      baseURL: "https://other/v1"',
        '',
      ].join('\n'),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-mm1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('minimax-code', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.equal(getYamlScalar(raw, 'defaultModel'), 'custom_provider:ihui/group/daily')
    assert.equal(getYamlScalar(raw, 'permissionMode'), 'auto', '其它顶层键保留')
    assert.equal(
      getYamlPathScalar(raw, ['custom_provider', 'other', 'options', 'baseURL']),
      'https://other/v1',
      '其它 provider 保留',
    )
    assert.equal(
      getYamlPathScalar(raw, ['custom_provider', 'ihui', 'options', 'baseURL']),
      'https://aizhs.top/v1',
    )
    assert.equal(
      getYamlPathScalar(raw, ['custom_provider', 'ihui', 'options', 'apiKey']),
      'sk-mm1234567890',
    )
    assert.equal(getYamlPathScalar(raw, ['custom_provider', 'ihui', 'api']), 'openai-completions')
    const state = readAgentState('minimax-code', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.apiKeyMasked, 'sk-m****7890')
    assert.equal(applyAgentConfig('minimax-code', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig deepseek-harness:settings.yaml 写 agent-default-model 与 llm-pi-ai.providers.ihui,保留其它块,Key 走环境变量,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.dsh')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.yaml')
    writeFileSync(
      cfg,
      [
        '# dsh settings',
        'theme: dark',
        'llm-pi-ai:',
        '  providers:',
        '    other:',
        '      displayName: "Other"',
        '',
      ].join('\n'),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-dsh1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('deepseek-harness', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('IHUI_API_KEY')))
    const raw = readFileSync(cfg, 'utf8')
    assert.equal(getYamlScalar(raw, 'theme'), 'dark', '其它顶层键保留')
    assert.equal(getYamlMappingScalar(raw, 'agent-default-model', 'provider'), 'ihui')
    assert.equal(getYamlMappingScalar(raw, 'agent-default-model', 'model'), 'group/daily')
    assert.equal(
      getYamlPathScalar(raw, ['llm-pi-ai', 'providers', 'other', 'displayName']),
      'Other',
      '其它 provider 保留',
    )
    assert.equal(
      getYamlPathScalar(raw, ['llm-pi-ai', 'providers', 'ihui', 'baseURL']),
      'https://aizhs.top/v1',
    )
    assert.equal(
      getYamlPathScalar(raw, ['llm-pi-ai', 'providers', 'ihui', 'apiKeyEnv']),
      'IHUI_API_KEY',
    )
    assert.equal(raw.includes('sk-dsh'), false, 'Key 不落盘')
    const state = readAgentState('deepseek-harness', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('deepseek-harness', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig qoder/qoder-cn:settings.json 写 modelConfigs.customModels 与 model.name,保留其它自定义模型与顶层键,幂等', () => {
  for (const [agentId, dirName] of [
    ['qoder', '.qoder'],
    ['qoder-cn', '.qoder-cn'],
  ]) {
    withTmp((home) => {
      const dir = join(home, dirName)
      mkdirSync(dir, { recursive: true })
      const cfg = join(dir, 'settings.json')
      writeFileSync(
        cfg,
        JSON.stringify(
          {
            theme: 'dark',
            modelConfigs: {
              customModels: [
                {
                  key: 'other',
                  displayName: 'Other',
                  provider: 'custom',
                  model: 'other-m',
                  baseURL: 'https://other/v1',
                  apiKey: 'sk-other',
                  format: 'openai',
                },
              ],
            },
            model: { name: 'other' },
          },
          null,
          2,
        ),
        'utf8',
      )
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-qoder1234567890',
        model: 'group/daily',
        home,
      }
      const res = applyAgentConfig(agentId, opts)
      assert.equal(res.changed, true)
      const parsed = JSON.parse(readFileSync(cfg, 'utf8'))
      assert.equal(parsed.theme, 'dark', '顶层其它键保留')
      assert.equal(parsed.modelConfigs.customModels.length, 2, '其它自定义模型保留')
      const mine = parsed.modelConfigs.customModels.find((m) => m.key === 'group/daily')
      assert.equal(mine.provider, 'custom')
      assert.equal(mine.model, 'group/daily')
      assert.equal(mine.baseURL, 'https://aizhs.top/v1')
      assert.equal(mine.apiKey, 'sk-qoder1234567890')
      assert.equal(mine.format, 'openai')
      assert.equal(parsed.model.name, 'group/daily')
      const state = readAgentState(agentId, { home })
      assert.equal(state.model, 'group/daily')
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(state.apiKeyMasked, 'sk-q****7890')
      assert.equal(applyAgentConfig(agentId, opts).changed, false, '幂等')
    })
  }
})

test('applyAgentConfig continue:config.yaml 替换/追加 name:IHUI 列表项,保留其它模型与 header,fast 写请求头并可关,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.continue')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yaml')
    writeFileSync(
      cfg,
      [
        'name: MyConfig',
        'version: 1.0.0',
        'schema: v1',
        'models:',
        '  - name: Other',
        '    provider: openai',
        '    model: gpt-4',
        '    apiKey: sk-other',
        'context:',
        '  - provider: code',
        '',
      ].join('\n'),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-cont1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('continue', { ...opts, fast: true })
    assert.equal(res.changed, true)
    let raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /name: MyConfig/, 'header 保留')
    assert.match(raw, /- name: Other/, '其它模型保留')
    assert.match(raw, /model: "group\/daily"/)
    assert.match(raw, /apiBase: "https:\/\/aizhs.top\/v1"/)
    assert.match(raw, /apiKey: "sk-cont1234567890"/)
    assert.match(raw, /X-IHUI-Fast-Mode: "1"/)
    assert.match(raw, /context:\n  - provider: code/, '其它顶层块保留')
    const state = readAgentState('continue', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('continue', { ...opts, fast: true }).changed, false, '幂等')
    const off = applyAgentConfig('continue', { ...opts, fast: false })
    assert.equal(off.changed, true)
    raw = readFileSync(cfg, 'utf8')
    assert.equal(raw.includes('X-IHUI-Fast-Mode'), false)
    assert.equal((raw.match(/name: "IHUI"/g) || []).length, 1, '只保留一项 IHUI', '切换模型不重复')
    applyAgentConfig('continue', { ...opts, model: 'group/fast' })
    raw = readFileSync(cfg, 'utf8')
    assert.equal((raw.match(/name: "IHUI"/g) || []).length, 1, '切换模型后仍只有一项')
    assert.match(raw, /model: "group\/fast"/)
  })
})

test('applyAgentConfig grok-build:config.toml 写 [model.ihui] 与 [models].default,保留其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.grok')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(
      cfg,
      '# grok config\n[model.other]\nmodel = "x"\nbase_url = "https://other/v1"\n',
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-grok1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('grok-build', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# grok config/m)
    assert.equal(getTomlValue(raw, 'models', 'default'), 'ihui')
    assert.equal(getTomlValue(raw, 'model.ihui', 'model'), 'group/daily')
    assert.equal(getTomlValue(raw, 'model.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'model.ihui', 'api_key'), 'sk-grok1234567890')
    assert.equal(getTomlValue(raw, 'model.ihui', 'api_backend'), 'chat_completions')
    assert.equal(getTomlValue(raw, 'model.other', 'model'), 'x', '其它模型保留')
    const state = readAgentState('grok-build', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('grok-build', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig vscode-chat/vscode-insiders/vscodium-chat:chatLanguageModels.json 写 IHUI 组与模型,保留其它组/模型,fast 可关,幂等', () => {
  for (const [agentId, productDir] of [
    ['vscode-chat', 'Code'],
    ['vscode-insiders', 'Code - Insiders'],
    ['vscodium-chat', 'VSCodium'],
  ]) {
    withTmp((home) => {
      const dir = join(home, '.config', productDir, 'User')
      mkdirSync(dir, { recursive: true })
      const cfg = join(dir, 'chatLanguageModels.json')
      writeFileSync(
        cfg,
        JSON.stringify([{ name: 'Other', vendor: 'openai', models: [{ id: 'gpt' }] }], null, 2),
        'utf8',
      )
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-vscode1234567890',
        model: 'group/daily',
        home,
      }
      const res = applyAgentConfig(agentId, { ...opts, fast: true })
      assert.equal(res.changed, true)
      const arr = JSON.parse(readFileSync(cfg, 'utf8'))
      assert.equal(arr.length, 2, '其它 provider 组保留')
      const group = arr.find((g) => g.name === 'IHUI')
      assert.equal(group.vendor, 'customendpoint')
      assert.equal(group.apiKey, 'sk-vscode1234567890')
      assert.equal(group.apiType, 'chat-completions')
      const m = group.models[0]
      assert.equal(m.id, 'group/daily')
      assert.equal(m.url, 'https://aizhs.top/v1/chat/completions')
      assert.equal(m.toolCalling, true)
      assert.equal(m.requestHeaders['X-IHUI-Fast-Mode'], '1')
      const state = readAgentState(agentId, { home })
      assert.equal(state.model, 'group/daily')
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(state.fast, true)
      assert.equal(applyAgentConfig(agentId, { ...opts, fast: true }).changed, false, '幂等')
      const off = applyAgentConfig(agentId, { ...opts, fast: false })
      assert.equal(off.changed, true)
      const group2 = JSON.parse(readFileSync(cfg, 'utf8')).find((g) => g.name === 'IHUI')
      assert.equal(group2.models[0].requestHeaders, undefined)
      // 切换模型保留旧 IHUI 模型
      applyAgentConfig(agentId, { ...opts, model: 'group/fast' })
      const group3 = JSON.parse(readFileSync(cfg, 'utf8')).find((g) => g.name === 'IHUI')
      assert.equal(group3.models.length, 2)
    })
  }
})

test('applyAgentConfig mistral-vibe:config.toml 写 [[providers]] name=ihui + [[models]] provider=ihui + active_model,保留其它块,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.vibe')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(
      cfg,
      [
        '# vibe config',
        'temperature = 0.2',
        '',
        '[[providers]]',
        'name = "other"',
        'api_base = "https://other/v1"',
        '',
        '[[models]]',
        'name = "other-m"',
        'provider = "other"',
        '',
      ].join('\n'),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-vibe1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('mistral-vibe', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('IHUI_API_KEY')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# vibe config/m)
    assert.match(raw, /name = "other"/, '其它 provider 保留')
    assert.match(raw, /name = "other-m"/, '其它模型保留')
    assert.equal((raw.match(/name = "ihui"/g) || []).length, 1)
    assert.match(raw, /api_base = "https:\/\/aizhs.top\/v1"/)
    assert.match(raw, /api_key_env_var = "IHUI_API_KEY"/)
    assert.match(raw, /^active_model = "group\/daily"$/m)
    assert.equal(raw.includes('sk-vibe'), false, 'Key 不落盘')
    const state = readAgentState('mistral-vibe', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('mistral-vibe', opts).changed, false, '幂等')
    // 再次切换模型不累积重复块
    applyAgentConfig('mistral-vibe', { ...opts, model: 'group/fast' })
    const raw2 = readFileSync(cfg, 'utf8')
    assert.equal((raw2.match(/name = "ihui"/g) || []).length, 1)
    assert.match(raw2, /^active_model = "group\/fast"$/m)
  })
})

test('applyAgentConfig openclaw:openclaw.json 写 models.providers.ihui + agents.defaults.model.primary,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.openclaw')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'openclaw.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          models: { providers: { other: { baseUrl: 'https://other/v1' } } },
          agents: { defaults: { model: { fallback: 'other/x' } } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-claw1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openclaw', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.models.providers.other.baseUrl, 'https://other/v1', '其它 provider 保留')
    assert.equal(obj.models.providers.ihui.api, 'openai-completions')
    assert.equal(obj.models.providers.ihui.baseUrl, 'https://aizhs.top/v1')
    assert.equal(obj.models.providers.ihui.apiKey, 'sk-claw1234567890')
    assert.equal(obj.models.providers.ihui.models[0].id, 'group/daily')
    assert.equal(obj.models.providers.ihui.headers['X-IHUI-Fast-Mode'], '1')
    assert.equal(obj.agents.defaults.model.primary, 'ihui/group/daily')
    assert.equal(obj.agents.defaults.model.fallback, 'other/x', '其它默认回落保留')
    const state = readAgentState('openclaw', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('openclaw', { ...opts, fast: true }).changed, false, '幂等')
    applyAgentConfig('openclaw', { ...opts, model: 'group/fast' })
    const obj2 = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj2.models.providers.ihui.models.length, 2, '切换模型保留旧模型')
    assert.equal(obj2.agents.defaults.model.primary, 'ihui/group/fast')
  })
})

test('applyAgentConfig mimocode/deveco:同 OpenCode 的 provider.ihui + model=ihui/<模型>,保留其它设置,幂等', () => {
  for (const [agentId, dirName, fileName] of [
    ['mimocode', 'mimocode', 'mimocode.json'],
    ['deveco', 'deveco', 'deveco.json'],
  ]) {
    withTmp((home) => {
      const dir = join(home, '.config', dirName)
      mkdirSync(dir, { recursive: true })
      const cfg = join(dir, fileName)
      writeFileSync(
        cfg,
        JSON.stringify(
          {
            $schema: 'https://opencode.ai/config.json',
            theme: 'dark',
            provider: { other: { options: { baseURL: 'https://other/v1' } } },
          },
          null,
          2,
        ),
        'utf8',
      )
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-mimo1234567890',
        model: 'group/daily',
        home,
      }
      const res = applyAgentConfig(agentId, { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('fast')))
      const obj = JSON.parse(readFileSync(cfg, 'utf8'))
      assert.equal(obj.theme, 'dark', '其它设置保留')
      assert.equal(obj.provider.other.options.baseURL, 'https://other/v1', '其它 provider 保留')
      assert.equal(obj.provider.ihui.options.baseURL, 'https://aizhs.top/v1')
      assert.equal(obj.provider.ihui.options.apiKey, 'sk-mimo1234567890')
      assert.equal(obj.provider.ihui.npm, '@ai-sdk/openai-compatible')
      assert.ok(Object.prototype.hasOwnProperty.call(obj.provider.ihui.models, 'group/daily'))
      assert.equal(obj.model, 'ihui/group/daily')
      const state = readAgentState(agentId, { home })
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(applyAgentConfig(agentId, opts).changed, false, '幂等')
    })
  }
})

test('applyAgentConfig cursor-cli:cli-config.json 只写 model,保留 permissions 等其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.cursor')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'cli-config.json')
    writeFileSync(
      cfg,
      JSON.stringify({ model: 'gpt-5', permissions: { allow: ['ls'] } }, null, 2),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-cur1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('cursor-cli', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('model')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.model, 'group/daily')
    assert.deepEqual(obj.permissions, { allow: ['ls'] }, '其它键保留')
    assert.equal(readAgentState('cursor-cli', { home }).model, 'group/daily')
    assert.equal(applyAgentConfig('cursor-cli', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig stepcode:config.toml defaultProvider/defaultModel + models.json(Pi 格式),保留旧模型,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.stepcode')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(cfg, '# stepcode\ntheme = "dark"\n', 'utf8')
    const modelsPath = join(dir, 'models.json')
    writeFileSync(
      modelsPath,
      JSON.stringify(
        { providers: { other: { baseUrl: 'https://other/v1', models: [{ id: 'x' }] } } },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-step1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('stepcode', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# stepcode/m)
    assert.equal(getTomlValue(raw, '', 'theme'), 'dark', '其它键保留')
    assert.equal(getTomlValue(raw, '', 'defaultProvider'), 'ihui')
    assert.equal(getTomlValue(raw, '', 'defaultModel'), 'group/daily')
    const modelsObj = JSON.parse(readFileSync(modelsPath, 'utf8'))
    assert.equal(modelsObj.providers.other.models[0].id, 'x', '其它 provider 保留')
    assert.equal(modelsObj.providers.ihui.baseUrl, 'https://aizhs.top/v1')
    assert.equal(modelsObj.providers.ihui.apiKey, 'sk-step1234567890')
    assert.equal(modelsObj.providers.ihui.api, 'openai-completions')
    assert.equal(modelsObj.providers.ihui.models[0].id, 'group/daily')
    assert.equal(modelsObj.providers.ihui.headers['X-IHUI-Fast-Mode'], '1')
    const state = readAgentState('stepcode', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('stepcode', { ...opts, fast: true }).changed, false, '幂等')
  })
})

test('applyAgentConfig mothx:settings.json providers.ihui + defaultProvider/defaultModel,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.mothx')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          providers: { other: { api: 'openai-chat', baseURL: 'https://other/v1' } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-moth1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('mothx', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.providers.other.baseURL, 'https://other/v1', '其它 provider 保留')
    assert.equal(obj.providers.ihui.baseURL, 'https://aizhs.top/v1')
    assert.equal(obj.providers.ihui.apiKey, 'sk-moth1234567890')
    assert.equal(obj.providers.ihui.api, 'openai-chat')
    assert.equal(obj.providers.ihui.thinkingFormat, 'openai')
    assert.ok(Object.prototype.hasOwnProperty.call(obj.providers.ihui.models, 'group/daily'))
    assert.equal(obj.defaultProvider, 'ihui')
    assert.equal(obj.defaultModel, 'group/daily')
    const state = readAgentState('mothx', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('mothx', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig penguin-harness:.project_config.toml 写 [providers.ihui] + [[models]] + default_model,保留其它内容,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.penguin', 'data', 'default_project')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, '.project_config.toml')
    writeFileSync(
      cfg,
      [
        '# penguin',
        '[providers.other]',
        'type = "openai-chat"',
        '',
        '[[models]]',
        'provider = "other"',
        'model = "x"',
        '',
      ].join('\n'),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-peng1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('penguin-harness', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# penguin/m)
    assert.equal(getTomlValue(raw, 'providers.ihui', 'type'), 'openai-responses')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'api_key'), 'sk-peng1234567890')
    assert.equal(getTomlValue(raw, '', 'default_model'), 'group/daily')
    assert.match(raw, /provider = "other"/, '其它模型块保留')
    assert.equal((raw.match(/provider = "ihui"/g) || []).length, 1)
    const state = readAgentState('penguin-harness', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('penguin-harness', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig Pi 系(omo/prime-agent/mu/feynman):settings.json + models.json 双文件,保留旧设置与模型,幂等', () => {
  for (const [agentId, dirRel] of [
    ['omo', '.omo/agent'],
    ['prime-agent', '.prime/agent'],
    ['mu', '.mu/agent'],
    ['feynman', '.feynman/agent'],
  ]) {
    withTmp((home) => {
      const dir = join(home, ...dirRel.split('/'))
      mkdirSync(dir, { recursive: true })
      const settings = join(dir, 'settings.json')
      const models = join(dir, 'models.json')
      writeFileSync(
        settings,
        JSON.stringify({ theme: 'dark', defaultProvider: 'other', defaultModel: 'x' }, null, 2),
        'utf8',
      )
      writeFileSync(
        models,
        JSON.stringify(
          { providers: { other: { baseUrl: 'https://other/v1', models: [{ id: 'x' }] } } },
          null,
          2,
        ),
        'utf8',
      )
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-pi1234567890',
        model: 'group/daily',
        home,
      }
      const res = applyAgentConfig(agentId, { ...opts, fast: true })
      assert.equal(res.changed, true)
      const s = JSON.parse(readFileSync(settings, 'utf8'))
      assert.equal(s.theme, 'dark', '其它设置保留')
      assert.equal(s.defaultProvider, 'ihui')
      assert.equal(s.defaultModel, 'group/daily')
      const m = JSON.parse(readFileSync(models, 'utf8'))
      assert.equal(m.providers.other.models[0].id, 'x', '其它 provider 保留')
      assert.equal(m.providers.ihui.baseUrl, 'https://aizhs.top/v1')
      assert.equal(m.providers.ihui.apiKey, 'sk-pi1234567890')
      assert.equal(m.providers.ihui.models[0].id, 'group/daily')
      assert.equal(m.providers.ihui.headers['X-IHUI-Fast-Mode'], '1')
      const state = readAgentState(agentId, { home })
      assert.equal(state.model, 'group/daily')
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(state.fast, true)
      assert.equal(applyAgentConfig(agentId, { ...opts, fast: true }).changed, false, '幂等')
    })
  }
})

test('applyAgentConfig jcode:config.toml [providers.ihui] + [provider] default_provider/default_model,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.jcode')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(cfg, '# jcode\n[providers.other]\ntype = "openai-compatible"\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-jcode1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('jcode', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# jcode/m)
    assert.equal(getTomlValue(raw, 'providers.ihui', 'type'), 'openai-compatible')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'providers.ihui', 'api_key'), 'sk-jcode1234567890')
    assert.equal(getTomlValue(raw, 'provider', 'default_provider'), 'ihui')
    assert.equal(getTomlValue(raw, 'provider', 'default_model'), 'group/daily')
    assert.match(raw, /\[providers\.other\]/, '其它 provider 保留')
    const state = readAgentState('jcode', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('jcode', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig kigi:config.toml 复用 Grok Build 表([model.ihui] + [models].default),幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.kigi')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(cfg, '# kigi\n[model.other]\nmodel = "y"\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-kigi1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('kigi', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const raw = readFileSync(cfg, 'utf8')
    assert.equal(getTomlValue(raw, 'models', 'default'), 'ihui')
    assert.equal(getTomlValue(raw, 'model.ihui', 'model'), 'group/daily')
    assert.equal(getTomlValue(raw, 'model.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(raw, 'model.ihui', 'api_key'), 'sk-kigi1234567890')
    assert.equal(getTomlValue(raw, 'model.other', 'model'), 'y', '其它模型保留')
    const state = readAgentState('kigi', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('kigi', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig bub:config.yml 写 providers.ihui + model="ihui:<模型>",保留其它配置键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.bub')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yml')
    writeFileSync(cfg, '# bub\ntheme: dark\nproviders:\n  other:\n    type: openai\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-bub1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('bub', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const raw = readFileSync(cfg, 'utf8')
    assert.match(raw, /^# bub/m)
    assert.equal(getYamlScalar(raw, 'theme'), 'dark', '其它键保留')
    assert.equal(
      getYamlPathScalar(raw, ['providers', 'other', 'type']),
      'openai',
      '其它 provider 保留',
    )
    assert.equal(getYamlPathScalar(raw, ['providers', 'ihui', 'type']), 'openai')
    assert.equal(getYamlPathScalar(raw, ['providers', 'ihui', 'api_base']), 'https://aizhs.top/v1')
    assert.equal(getYamlPathScalar(raw, ['providers', 'ihui', 'api_key']), 'sk-bub1234567890')
    assert.equal(getYamlScalar(raw, 'model'), 'ihui:group/daily')
    const state = readAgentState('bub', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('bub', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig oi:config.json 写 providers.ihui(不写明文 Key)+ model="ihui/<模型>",保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'oi')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          providers: { other: { api: 'openai-completions', base_url: 'https://other/v1' } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-oi1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('oi', opts)
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Bearer local')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.providers.other.base_url, 'https://other/v1', '其它 provider 保留')
    assert.equal(obj.providers.ihui.api, 'openai-completions')
    assert.equal(obj.providers.ihui.base_url, 'https://aizhs.top/v1')
    assert.equal(obj.providers.ihui.models['group/daily'].context, 128000)
    assert.equal(
      Object.prototype.hasOwnProperty.call(obj.providers.ihui, 'api_key'),
      false,
      '不写明文 api_key',
    )
    assert.equal(obj.model, 'ihui/group/daily')
    const state = readAgentState('oi', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('oi', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig fx:settings.json 写免 Key provider + provider/models.ihui,保留 tool_choice_mode=omit 与其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.fx')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          provider: 'gateway',
          providers: {
            ihui: { tool_choice_mode: 'omit', auth: { type: 'none' } },
            other: { base_url: 'https://other/v1' },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-fx1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('fx', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('auth none')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.providers.other.base_url, 'https://other/v1', '其它 provider 保留')
    assert.equal(obj.providers.ihui.protocol, 'openai-chat-completions')
    assert.equal(obj.providers.ihui.base_url, 'https://aizhs.top/v1')
    assert.deepEqual(obj.providers.ihui.auth, { type: 'none' })
    assert.equal(obj.providers.ihui.tool_choice_mode, 'omit', '用户选的 tool_choice_mode 保留')
    assert.equal(obj.providers.ihui.model_metadata['group/daily'].supports_tool_use, true)
    assert.equal(obj.provider, 'ihui')
    assert.equal(obj.models.ihui, 'group/daily')
    const state = readAgentState('fx', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('fx', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig omp:config.yml modelRoles.default + models.yml providers.ihui 块,保留其它角色/其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.omp', 'agent')
    mkdirSync(dir, { recursive: true })
    const config = join(dir, 'config.yml')
    const models = join(dir, 'models.yml')
    writeFileSync(config, 'theme: dark\nmodelRoles:\n  smol: other/x\n  default: other/y\n', 'utf8')
    writeFileSync(models, 'providers:\n  other:\n    baseUrl: "https://other/v1"\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-omp1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('omp', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const cfgRaw = readFileSync(config, 'utf8')
    assert.equal(getYamlScalar(cfgRaw, 'theme'), 'dark', '其它设置保留')
    assert.equal(getYamlMappingScalar(cfgRaw, 'modelRoles', 'smol'), 'other/x', '其它角色保留')
    assert.equal(getYamlMappingScalar(cfgRaw, 'modelRoles', 'default'), 'ihui/group/daily')
    const modelsRaw = readFileSync(models, 'utf8')
    assert.equal(
      getYamlPathScalar(modelsRaw, ['providers', 'other', 'baseUrl']),
      'https://other/v1',
      '其它 provider 保留',
    )
    assert.equal(
      getYamlPathScalar(modelsRaw, ['providers', 'ihui', 'baseUrl']),
      'https://aizhs.top/v1',
    )
    assert.equal(getYamlPathScalar(modelsRaw, ['providers', 'ihui', 'apiKey']), 'sk-omp1234567890')
    assert.match(modelsRaw, /- id: "group\/daily"/)
    assert.match(modelsRaw, /X-IHUI-Fast-Mode: "1"/)
    const state = readAgentState('omp', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('omp', { ...opts, fast: true }).changed, false, '幂等')
  })
})

test('applyAgentConfig nanobot:config.json providers.ihui + agents.defaults.provider/model/contextWindowTokens,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.nanobot')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          providers: { other: { apiBase: 'https://other/v1', apiKey: 'x' } },
          agents: { defaults: { model: 'other/x' } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-nano1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('nanobot', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.providers.other.apiBase, 'https://other/v1', '其它 provider 保留')
    assert.equal(obj.providers.ihui.apiBase, 'https://aizhs.top/v1')
    assert.equal(obj.providers.ihui.apiKey, 'sk-nano1234567890')
    assert.equal(obj.providers.ihui.extraHeaders['User-Agent'], 'nanobot')
    assert.equal(obj.agents.defaults.provider, 'ihui')
    assert.equal(obj.agents.defaults.model, 'ihui/group/daily')
    assert.equal(obj.agents.defaults.contextWindowTokens, 128000)
    const state = readAgentState('nanobot', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('nanobot', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig paimon:config.json model=litellm:<模型> + providers.litellm + compaction.context_window,保留其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'paimon')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.json')
    writeFileSync(
      cfg,
      JSON.stringify({ theme: 'dark', providers: { openai: { api_key: 'x' } } }, null, 2),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pai1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('paimon', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.providers.openai.api_key, 'x', '其它 provider 保留')
    assert.equal(obj.providers.litellm.api_base, 'https://aizhs.top/v1')
    assert.equal(obj.providers.litellm.api_key, 'sk-pai1234567890')
    assert.equal(obj.model, 'litellm:group/daily')
    assert.equal(obj.compaction.context_window, 128000)
    const state = readAgentState('paimon', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('paimon', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig empryo:providers 数组追加 ihui 项 + defaultModel=ihui/<模型>,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.empryo')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          providers: [{ id: 'openai', name: 'OpenAI', baseURL: 'https://api.openai.com/v1' }],
          defaultModel: 'openai/gpt-5',
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-emp1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('empryo', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.providers[0].id, 'openai', '用户原 provider 保留')
    const ours = obj.providers.find((p) => p.id === 'ihui')
    assert.equal(ours.baseURL, 'https://aizhs.top/v1')
    assert.equal(ours.modelsAPI, 'https://aizhs.top/v1/models')
    assert.equal(obj.defaultModel, 'ihui/group/daily')
    const state = readAgentState('empryo', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('empryo', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig zoo-code:settings.json 指向导入文件 + providerProfiles.apiConfigs.ihui,保留用户设置,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'Code', 'User')
    mkdirSync(dir, { recursive: true })
    const settings = join(dir, 'settings.json')
    writeFileSync(
      settings,
      JSON.stringify(
        { 'editor.fontSize': 14, 'zoo-code.autoImportSettingsPath': '/old.json' },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-zoo1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('zoo-code', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Reload Window')))
    const s = JSON.parse(readFileSync(settings, 'utf8'))
    assert.equal(s['editor.fontSize'], 14, '用户设置保留')
    const importFile = join(
      dir,
      'globalStorage',
      'zoocodeorganization.zoo-code',
      'settings',
      'magpie-import.json',
    )
    assert.equal(s['zoo-code.autoImportSettingsPath'], importFile)
    const imp = JSON.parse(readFileSync(importFile, 'utf8'))
    assert.equal(imp.providerProfiles.currentApiConfigName, 'ihui')
    const p = imp.providerProfiles.apiConfigs.ihui
    assert.equal(p.apiProvider, 'openai')
    assert.equal(p.openAiBaseUrl, 'https://aizhs.top/v1')
    assert.equal(p.openAiApiKey, 'sk-zoo1234567890')
    assert.equal(p.openAiModelId, 'group/daily')
    assert.equal(p.openAiCustomModelInfo.contextWindow, 128000)
    const state = readAgentState('zoo-code', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('zoo-code', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig muse:补 schema_version:1 + endpoint_transport(base_url,auth none) + model,保留其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'muse')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(cfg, JSON.stringify({ theme: 'dark' }, null, 2), 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-muse1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('muse', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它设置保留')
    assert.equal(obj.schema_version, 1)
    assert.equal(obj.endpoint_transport.base_url, 'https://aizhs.top/v1')
    assert.equal(obj.endpoint_transport.auth, 'none')
    assert.equal(obj.model, 'group/daily')
    const state = readAgentState('muse', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('muse', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig ante:catalog.json providers.ihui + settings.json provider/model,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.ante')
    mkdirSync(dir, { recursive: true })
    const catalog = join(dir, 'catalog.json')
    const settings = join(dir, 'settings.json')
    writeFileSync(
      catalog,
      JSON.stringify(
        {
          providers: { own: { base_url: 'https://own/v1', wire_style: 'OpenAiCompatible' } },
          models: { x: 1 },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      settings,
      JSON.stringify({ provider: 'own', model: 'own-1', theme: 'dark' }, null, 2),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-ante1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('ante', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const c = JSON.parse(readFileSync(catalog, 'utf8'))
    assert.equal(c.providers.own.base_url, 'https://own/v1', '用户原 provider 保留')
    assert.equal(c.models.x, 1, 'models 段保留')
    assert.equal(c.providers.ihui.base_url, 'https://aizhs.top/v1')
    assert.equal(c.providers.ihui.wire_style, 'OpenAiCompatible')
    assert.equal(c.providers.ihui.preferred_models[0].id, 'group/daily')
    assert.equal(c.providers.ihui.preferred_models[0].context_limit, 128000)
    const s = JSON.parse(readFileSync(settings, 'utf8'))
    assert.equal(s.provider, 'ihui')
    assert.equal(s.model, 'group/daily')
    assert.equal(s.theme, 'dark', '其它设置保留')
    const state = readAgentState('ante', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('ante', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig atomcode:config.toml provider_accounts.ihui + [models."ihui/<模型>"] + 顶层默认,保留注释,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.atomcode')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(
      cfg,
      '# my config\ntheme = "dark"\n\n[providers.own]\nbase_url = "https://own/v1"\n',
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-atom1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('atomcode', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const text = readFileSync(cfg, 'utf8')
    assert.ok(text.includes('# my config'), '注释保留')
    assert.ok(text.includes('[providers.own]'), '原 provider 段保留')
    assert.equal(getTomlValue(text, 'provider_accounts.ihui', 'provider'), 'openai-compatible')
    assert.equal(getTomlValue(text, 'provider_accounts.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(text, 'provider_accounts.ihui', 'api_key'), 'sk-atom1234567890')
    assert.equal(getTomlValue(text, 'models."ihui/group/daily"', 'model'), 'group/daily')
    assert.equal(getTomlValue(text, 'models."ihui/group/daily"', 'context_window'), 128000)
    assert.equal(getTomlValue(text, '', 'default_model'), 'ihui/group/daily')
    const state = readAgentState('atomcode', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('atomcode', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig craft-agents:llmConnections 追加 ihui 连接并设为默认,保留用户连接,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.craft-agent')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          workspaces: [{ id: 'w1' }],
          llmConnections: [
            { slug: 'mine', name: 'Mine', providerType: 'anthropic', baseUrl: 'https://x' },
          ],
          defaultLlmConnection: 'mine',
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-craft1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('craft-agents', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.workspaces.length, 1, 'workspaces 保留')
    assert.ok(
      obj.llmConnections.some((c) => c.slug === 'mine'),
      '用户连接保留',
    )
    const ours = obj.llmConnections.find((c) => c.slug === 'ihui')
    assert.equal(ours.providerType, 'pi_compat')
    assert.equal(ours.authType, 'none')
    assert.equal(ours.baseUrl, 'https://aizhs.top/v1')
    assert.equal(ours.defaultModel, 'group/daily')
    assert.equal(ours.customEndpoint.api, 'openai-completions')
    assert.equal(obj.defaultLlmConnection, 'ihui')
    const state = readAgentState('craft-agents', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('craft-agents', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig openbot:providers 追加 ihui 端点(version 1),保留其它端点,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'OpenBot')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'openbot-custom-providers-v1.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          version: 1,
          providers: [
            { id: 'own', name: 'Own', baseUrl: 'https://own/v1', models: [], secret: null },
          ],
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-bot1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openbot', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.version, 1)
    assert.ok(
      obj.providers.some((p) => p.id === 'own'),
      '用户端点保留',
    )
    const ours = obj.providers.find((p) => p.id === 'ihui')
    assert.equal(ours.baseUrl, 'https://aizhs.top/v1')
    assert.equal(ours.models[0].id, 'group/daily')
    assert.equal(ours.models[0].contextWindow, 128000)
    assert.equal(ours.secret, null)
    const state = readAgentState('openbot', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('openbot', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig morph:llm 段 inference_provider/endpoint/api_key/model/context_window_tokens,保留其它键', () => {
  withTmp((home) => {
    const dir = join(home, '.morph')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.yaml')
    writeFileSync(cfg, 'theme: dark\nllm:\n  profile: work\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-morph1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('morph', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const text = readFileSync(cfg, 'utf8')
    assert.equal(getYamlScalar(text, 'theme'), 'dark')
    assert.equal(
      getYamlMappingScalar(text, 'llm', 'inference_provider'),
      'openai_response_compatible',
    )
    assert.equal(getYamlMappingScalar(text, 'llm', 'endpoint'), 'https://aizhs.top/v1')
    assert.equal(getYamlMappingScalar(text, 'llm', 'api_key'), 'sk-morph1234567890')
    assert.equal(String(getYamlMappingScalar(text, 'llm', 'context_window_tokens')), '128000')
    assert.ok(text.includes('context_window_tokens: 128000'), '写成整数而不是字符串')
    const state = readAgentState('morph', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('morph', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig openpencil:settings.json version:1 + builtin_agents 追加 ihui 条目,保留其它设置,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'openpencil')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'settings.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        { version: 1, theme: 'dark', builtin_agents: [{ id: 'builtin-1', display_name: 'Own' }] },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pen1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openpencil', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.version, 1)
    assert.equal(obj.theme, 'dark')
    assert.ok(
      obj.builtin_agents.some((a) => a.id === 'builtin-1'),
      '用户条目保留',
    )
    const ours = obj.builtin_agents.find((a) => a.id === 'ihui')
    assert.equal(ours.kind, 'openai-compat')
    assert.equal(ours.base_url, 'https://aizhs.top/v1')
    assert.equal(ours.model, 'group/daily')
    assert.equal(ours.enabled, true)
    const state = readAgentState('openpencil', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('openpencil', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig astrbot:provider_sources ihui + provider ihui/<模型> + agent_runner 默认,保留用户项,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.astrbot', 'data')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'cmd_config.json')
    writeFileSync(
      cfg,
      JSON.stringify(
        {
          theme: 'dark',
          provider_sources: [
            { id: 'openai', provider: 'openai', api_base: 'https://api.openai.com/v1' },
          ],
          provider: [{ id: 'openai/gpt', provider_source_id: 'openai', model: 'gpt' }],
          agent_runner: { runner_type: 'local', config: { model: { provider_id: 'openai/gpt' } } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-astr1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('astrbot', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(cfg, 'utf8'))
    assert.equal(obj.theme, 'dark')
    assert.ok(
      obj.provider_sources.some((s) => s.id === 'openai'),
      '用户 source 保留',
    )
    assert.ok(
      obj.provider.some((p) => p.id === 'openai/gpt'),
      '用户模型保留',
    )
    const src = obj.provider_sources.find((s) => s.id === 'ihui')
    assert.equal(src.api_base, 'https://aizhs.top/v1')
    assert.deepEqual(src.key, ['sk-astr1234567890'])
    assert.equal(src.type, 'openai_chat_completion')
    const ours = obj.provider.find((p) => p.provider_source_id === 'ihui')
    assert.equal(ours.id, 'ihui/group/daily')
    assert.equal(ours.model, 'group/daily')
    assert.equal(obj.agent_runner.config.model.provider_id, 'ihui/group/daily')
    const state = readAgentState('astrbot', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('astrbot', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig snow:profiles/ihui.json + active-profile.json + config.json 副本,保留用户原配置字段,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.snow')
    mkdirSync(join(dir, 'profiles'), { recursive: true })
    writeFileSync(
      join(dir, 'profiles', 'default.json'),
      JSON.stringify(
        { snowcfg: { theme: 'dark', apiKey: 'user-key', advancedModel: 'gpt' } },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      join(dir, 'config.json'),
      JSON.stringify(
        { snowcfg: { theme: 'dark', apiKey: 'user-key', advancedModel: 'gpt' } },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      join(dir, 'active-profile.json'),
      JSON.stringify({ activeProfile: 'default' }, null, 2),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-snow1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('snow', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const prof = JSON.parse(readFileSync(join(dir, 'profiles', 'ihui.json'), 'utf8'))
    assert.equal(prof.snowcfg.theme, 'dark', '用户原字段保留')
    assert.equal(prof.snowcfg.baseUrl, 'https://aizhs.top/v1')
    assert.equal(prof.snowcfg.apiKey, 'sk-snow1234567890')
    assert.equal(prof.snowcfg.advancedModel, 'group/daily')
    assert.equal(prof.snowcfg.requestMethod, 'chat')
    assert.equal(
      JSON.parse(readFileSync(join(dir, 'active-profile.json'), 'utf8')).activeProfile,
      'ihui',
    )
    assert.deepEqual(
      JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')),
      prof,
      'config.json 是当前 profile 的副本',
    )
    const state = readAgentState('snow', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('snow', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig grok-app:agent-home/config.toml [model.ihui] 通道,保留原路由与其它键,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.grok-app', 'agent-home')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    writeFileSync(cfg, '[models]\ndefault = "grok"\n\n[mcp_servers.foo]\ncommand = "x"\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-grok1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('grok-app', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Use')))
    const text = readFileSync(cfg, 'utf8')
    assert.equal(getTomlValue(text, 'models', 'default'), 'grok', '原路由不被改写')
    assert.equal(getTomlValue(text, 'mcp_servers.foo', 'command'), 'x', '其它段保留')
    assert.equal(getTomlValue(text, 'model.ihui', 'model'), 'group/daily')
    assert.equal(getTomlValue(text, 'model.ihui', 'base_url'), 'https://aizhs.top/v1')
    assert.equal(getTomlValue(text, 'model.ihui', 'api_key'), 'sk-grok1234567890')
    assert.equal(getTomlValue(text, 'model.ihui', 'api_backend'), 'chat_completions')
    assert.equal(getTomlValue(text, 'model.ihui', 'supports_reasoning_effort'), false)
    assert.equal(getTomlValue(text, 'model.ihui', 'context_window'), 128000)
    const state = readAgentState('grok-app', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('grok-app', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig miniq:settings.json 的 provider 对象,保留其它设置,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.local', 'share', 'miniq')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'settings.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          mcpServers: { a: 1 },
          provider: {
            baseUrl: 'https://x/v1',
            apiKey: 'old',
            model: 'old-model',
            apiProtocol: 'auto',
            reasoningEffort: 'high',
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-mini1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('miniq', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('重启')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.mcpServers.a, 1, '其它设置保留')
    assert.equal(obj.provider.baseUrl, 'https://aizhs.top/v1')
    assert.equal(obj.provider.apiKey, 'sk-mini1234567890')
    assert.equal(obj.provider.model, 'group/daily')
    assert.equal(obj.provider.apiProtocol, 'chat_completions')
    assert.equal(obj.provider.reasoningEffort, 'high', '用户 provider 其它字段保留')
    const state = readAgentState('miniq', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('miniq', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig cc-haha:cc-haha/providers.json 维护 ihui 条目并设为 activeId,保留其它 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.claude', 'cc-haha')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'providers.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          schemaVersion: 11,
          activeId: 'claude-official',
          providers: [{ id: 'claude-official', presetId: 'claude-official', name: 'Claude' }],
          providerOrder: ['claude-official'],
          officialProviderModels: {},
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-haha1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('cc-haha', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('cc-haha')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.activeId, 'ihui')
    assert.equal(obj.providers.length, 2, '用户原 provider 保留')
    assert.equal(obj.providers[0].id, 'claude-official')
    const mine = obj.providers[1]
    assert.equal(mine.id, 'ihui')
    assert.equal(mine.baseUrl, 'https://aizhs.top')
    assert.equal(mine.apiFormat, 'anthropic')
    assert.equal(mine.models.main, 'group/daily')
    assert.equal(mine.modelContextWindows['group/daily'], 128000)
    assert.deepEqual(obj.providerOrder, ['ihui', 'claude-official'], '排在官方内置之前')
    const state = readAgentState('cc-haha', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('cc-haha', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig copilot-jetbrains:byok.json 写 ihui 三键,保留用户其它键与隐藏标记,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'github-copilot')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'byok.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          'user-provider-config': { groupName: 'x', apiType: 'chatCompletions' },
          'ihui-models-config': { 'group/daily': { isRegistered: false } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-jb1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('copilot-jetbrains', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('JetBrains')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.deepEqual(
      obj['user-provider-config'],
      { groupName: 'x', apiType: 'chatCompletions' },
      '用户其它键保留',
    )
    assert.deepEqual(obj['ihui-provider-config'], { groupName: 'ihui', apiType: 'chatCompletions' })
    assert.equal(obj['ihui-api-key'], 'sk-jb1234567890')
    const entry = obj['ihui-models-config']['group/daily']
    assert.equal(entry.deploymentUrl, 'https://aizhs.top/v1/chat/completions')
    assert.equal(entry.isRegistered, false, 'IDE 里隐藏的模型保持隐藏')
    assert.equal(entry.isCustomModel, true)
    assert.equal(entry.modelCapabilities.name, 'IHUI · group/daily')
    assert.equal(entry.modelCapabilities.maxInputTokens, 128000)
    assert.equal(entry.modelCapabilities.toolCalling, true)
    const state = readAgentState('copilot-jetbrains', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('copilot-jetbrains', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig reasonix:config.toml 写 [[providers]] ihui 与 default_model,.env 写 Key,保留他方 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.reasonix')
    mkdirSync(dir, { recursive: true })
    const cfg = join(dir, 'config.toml')
    const envFile = join(dir, '.env')
    writeFileSync(
      cfg,
      'default_model = "other/m1"\n\n[[providers]]\nname = "other"\nkind = "openai"\nbase_url = "https://other.example/v1"\n',
      'utf8',
    )
    writeFileSync(envFile, 'OTHER_KEY=abc\n', 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-reasonix1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('reasonix', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Reasonix')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const toml = readFileSync(cfg, 'utf8')
    assert.ok(toml.includes('name = "other"'), '他方 provider 保留')
    assert.ok(toml.includes('name = "ihui"'))
    assert.ok(toml.includes('base_url = "https://aizhs.top/v1"'))
    assert.ok(toml.includes('api_key_env = "IHUI_REASONIX_API_KEY"'))
    assert.ok(toml.includes('models = ["group/daily"]'))
    assert.ok(toml.includes('default = "group/daily"'))
    assert.ok(toml.includes('reasoning_protocol = "openai"'))
    assert.ok(toml.includes('default_model = "ihui/group/daily"'))
    assert.ok(!toml.includes('sk-reasonix1234567890'), 'Key 不落 config.toml')
    const envText = readFileSync(envFile, 'utf8')
    assert.ok(envText.includes('OTHER_KEY=abc'), '他方环境变量保留')
    assert.ok(envText.includes('IHUI_REASONIX_API_KEY=sk-reasonix1234567890'))
    const state = readAgentState('reasonix', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('reasonix', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig tuanjie-cowork:settings.json 写 ihui provider 与 model,保留用户条目,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.codely')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'settings.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          theme: 'dark',
          customModelProviders: [
            {
              id: 'custom-provider',
              name: 'mine',
              baseUrl: 'https://mine.example/v1',
              apiKey: 'x',
              authType: 'openai',
            },
          ],
          customModels: [
            { id: 'm1', model: 'foo', providerId: 'custom-provider', wireApi: 'chat' },
          ],
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-tj1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('tuanjie-cowork', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Tuanjie Cowork')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.theme, 'dark', '顶层其它键保留')
    assert.equal(obj.customModelProviders.length, 2, '用户 provider 保留')
    assert.ok(obj.customModelProviders.some((p) => p.id === 'custom-provider'))
    assert.ok(obj.customModels.some((m) => m.id === 'm1'))
    const prov = obj.customModelProviders.find((p) => p.id === 'ihui')
    assert.equal(prov.baseUrl, 'https://aizhs.top/v1')
    assert.equal(prov.apiKey, 'sk-tj1234567890')
    assert.equal(prov.authType, 'openai')
    const mod = obj.customModels.find((m) => m.id === 'ihui')
    assert.equal(mod.providerId, 'ihui')
    assert.equal(mod.model, 'group/daily')
    assert.equal(mod.displayName, 'group/daily')
    assert.equal(mod.wireApi, 'chat')
    assert.deepEqual(mod.roles, ['model'])
    const state = readAgentState('tuanjie-cowork', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('tuanjie-cowork', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig nextai-translator:config.json 写 OpenAI 五项,保留其它设置,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'xyz.yetone.apps.openai-translator')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify({ language: 'zh-Hans', theme: 'system', provider: 'DeepSeek' }, null, 2),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-nextai1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('nextai-translator', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('NextAI Translator')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.language, 'zh-Hans', '其它设置保留')
    assert.equal(obj.theme, 'system')
    assert.equal(obj.provider, 'OpenAI')
    assert.equal(obj.apiURL, 'https://aizhs.top')
    assert.equal(obj.apiURLPath, '/v1/chat/completions')
    assert.equal(obj.apiKeys, 'sk-nextai1234567890')
    assert.equal(obj.apiModel, 'group/daily')
    const state = readAgentState('nextai-translator', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('nextai-translator', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig juggler:accounts.json 写 custom-ihui 账号,credentials.json 写 Key,保留用户账号与凭据,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.juggler')
    mkdirSync(dir, { recursive: true })
    const accounts = join(dir, 'accounts.json')
    const creds = join(dir, 'credentials.json')
    writeFileSync(
      accounts,
      JSON.stringify(
        {
          version: 1,
          accounts: {
            'custom-mine': {
              type: 'openai-compatible',
              displayName: 'mine',
              settings: { baseURL: 'https://mine.example/v1' },
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(creds, JSON.stringify({ custom_mine_api_key: 'minekey' }, null, 2), 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-juggler1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('juggler', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Juggler')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const a = JSON.parse(readFileSync(accounts, 'utf8'))
    assert.equal(a.version, 1)
    assert.ok(a.accounts['custom-mine'], '用户账号保留')
    assert.equal(a.accounts['custom-ihui'].type, 'openai-compatible')
    assert.equal(a.accounts['custom-ihui'].displayName, 'IHUI')
    assert.equal(a.accounts['custom-ihui'].settings.baseURL, 'https://aizhs.top/v1')
    const c = JSON.parse(readFileSync(creds, 'utf8'))
    assert.equal(c.custom_mine_api_key, 'minekey', '用户凭据保留')
    assert.equal(c.custom_ihui_api_key, 'sk-juggler1234567890')
    const state = readAgentState('juggler', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('juggler', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig open-code-review:config.json 写 custom_providers.ihui 并切 provider/model,保留他方 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.opencodereview')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          provider: 'deepseek',
          model: 'deepseek-chat',
          custom_providers: {
            mine: { protocol: 'openai', url: 'https://mine.example/v1', api_key: 'x', model: 'm' },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-ocr1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('open-code-review', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Open Code Review')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.provider, 'ihui')
    assert.equal(obj.model, 'group/daily')
    assert.equal(obj.custom_providers.mine.url, 'https://mine.example/v1', '他方 provider 保留')
    const entry = obj.custom_providers.ihui
    assert.equal(entry.protocol, 'openai')
    assert.equal(entry.url, 'https://aizhs.top/v1')
    assert.equal(entry.api_key, 'sk-ocr1234567890')
    assert.equal(entry.model, 'group/daily')
    const state = readAgentState('open-code-review', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('open-code-review', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig qwenpaw:写 custom/ihui.json provider 与默认 agent.json active_model,保留其它字段,幂等', () => {
  withTmp((home) => {
    const work = join(home, '.qwenpaw')
    const workspace = join(work, 'workspaces', 'default')
    mkdirSync(workspace, { recursive: true })
    const providerFile = join(home, '.qwenpaw.secret', 'providers', 'custom', 'ihui.json')
    const agentFile = join(workspace, 'agent.json')
    writeFileSync(
      join(work, 'config.json'),
      JSON.stringify(
        {
          agents: {
            profiles: {
              default: { id: 'default', workspace_dir: 'workspaces/default', enabled: true },
            },
            agent_order: ['default'],
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      agentFile,
      JSON.stringify(
        { thinking_level: 'high', subagent_model: { provider_id: 'x', model: 'y' } },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-qp1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('qwenpaw', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('QwenPaw')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const prov = JSON.parse(readFileSync(providerFile, 'utf8'))
    assert.equal(prov.id, 'ihui')
    assert.equal(prov.name, 'IHUI')
    assert.equal(prov.base_url, 'https://aizhs.top/v1')
    assert.equal(prov.api_key, 'sk-qp1234567890')
    assert.equal(prov.chat_model, 'OpenAIChatModel')
    assert.equal(prov.is_custom, true)
    assert.equal(prov.extra_models.length, 1)
    assert.equal(prov.extra_models[0].id, 'group/daily')
    assert.equal(prov.extra_models[0].supports_tool_calling, true)
    const agent = JSON.parse(readFileSync(agentFile, 'utf8'))
    assert.equal(agent.thinking_level, 'high', '其它字段保留')
    assert.deepEqual(agent.active_model, { provider_id: 'ihui', model: 'group/daily' })
    const state = readAgentState('qwenpaw', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('qwenpaw', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig raycast:providers.yaml 写 ihui 列表项,保留他方 providers 与注释,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'raycast', 'ai')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'providers.yaml')
    writeFileSync(
      file,
      '# user comment\nproviders:\n  - id: other\n    name: Other\n    base_url: https://other.example/v1\n    models:\n      - id: m1\n        name: m1\ntools:\n  enabled: true\n',
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-ray1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('raycast', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Raycast')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const yaml = readFileSync(file, 'utf8')
    assert.ok(yaml.includes('# user comment'), '注释保留')
    assert.ok(yaml.includes('id: other'), '他方 provider 保留')
    assert.ok(yaml.includes('tools:'), '顶层其它段保留')
    assert.ok(yaml.includes('- id: ihui'))
    assert.ok(yaml.includes('name: IHUI'))
    assert.ok(yaml.includes('base_url: https://aizhs.top/v1'))
    assert.ok(yaml.includes('ihui: sk-ray1234567890'))
    assert.ok(yaml.includes('- id: group/daily'))
    assert.ok(yaml.includes('tools:\n            supported: true'))
    const state = readAgentState('raycast', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('raycast', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig openhanako:写 provider-catalog.json 的 ihui provider 与主 agent config.yaml models.chat,保留他方字段,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.hanako')
    const agentDir = join(dir, 'agents', 'hana')
    mkdirSync(join(dir, 'user'), { recursive: true })
    mkdirSync(agentDir, { recursive: true })
    const catalog = join(dir, 'provider-catalog.json')
    const cfg = join(agentDir, 'config.yaml')
    writeFileSync(
      catalog,
      JSON.stringify(
        {
          catalogVersion: 2,
          providers: {
            other: {
              display_name: 'Other',
              base_url: 'https://o.example/v1',
              api: 'openai-completions',
              api_key: 'x',
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      join(dir, 'user', 'preferences.json'),
      JSON.stringify({ primaryAgent: 'hana' }),
      'utf8',
    )
    writeFileSync(
      cfg,
      'persona: helper\nmodels:\n  chat:\n    id: "old"\n    provider: "other"\n  other: true\n',
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-hana1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openhanako', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('OpenHanako')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const cat = JSON.parse(readFileSync(catalog, 'utf8'))
    assert.equal(cat.catalogVersion, 2)
    assert.ok(cat.providers.other, '他方 provider 保留')
    const p = cat.providers.ihui
    assert.equal(p.display_name, 'IHUI')
    assert.equal(p.base_url, 'https://aizhs.top/v1')
    assert.equal(p.api, 'openai-completions')
    assert.equal(p.api_key, 'sk-hana1234567890')
    assert.equal(p.models.length, 1)
    assert.equal(p.models[0].id, 'group/daily')
    const yaml = readFileSync(cfg, 'utf8')
    assert.ok(yaml.includes('persona: helper'), 'agent 其它设置保留')
    assert.ok(yaml.includes('other: true'), 'models 其它键保留')
    assert.ok(yaml.includes('id: "group/daily"'))
    assert.ok(yaml.includes('provider: "ihui"'))
    const state = readAgentState('openhanako', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('openhanako', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig liveagent:JSONC config.json 写 ihui provider,保留他方 provider,切 demo 默认,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.liveagent')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      '{\n  // K-brain config\n  "defaultProvider": "demo",\n  "defaultModel": "model1",\n  "providers": {\n    "mine": { "name": "Mine", "type": "codex", "baseUrl": "https://m.example/v1", "api": "openai-completions", "apiKey": "x", "models": [] },\n  },\n}\n',
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-la1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('liveagent', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('LiveAgent')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.defaultProvider, 'ihui')
    assert.equal(obj.defaultModel, 'group/daily')
    assert.ok(obj.providers.mine, '他方 provider 保留')
    const p = obj.providers.ihui
    assert.equal(p.name, 'IHUI')
    assert.equal(p.type, 'codex')
    assert.equal(p.baseUrl, 'https://aizhs.top/v1')
    assert.equal(p.api, 'openai-completions')
    assert.equal(p.apiKey, 'sk-la1234567890')
    assert.equal(p.activeModels, null)
    assert.equal(p.requestFormat, 'openai-completions')
    assert.deepEqual(p.modelOrder, ['group/daily'])
    assert.equal(p.models[0].id, 'group/daily')
    assert.deepEqual(p.models[0].input, ['text'])
    const state = readAgentState('liveagent', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('liveagent', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig obsidian:多个 vault 写 Copilot 4 data.json,保留他方 provider 与用户模型,幂等', () => {
  withTmp((home) => {
    const mk = (name, manifestVersion, data) => {
      const vault = join(home, name)
      const dir = join(vault, '.obsidian', 'plugins', 'copilot')
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, 'manifest.json'),
        JSON.stringify({ version: manifestVersion }),
        'utf8',
      )
      if (data) writeFileSync(join(dir, 'data.json'), JSON.stringify(data), 'utf8')
      return { vault, dir }
    }
    const a = mk('vault-a', '4.0.19', {
      providers: { other: { providerId: 'other', baseUrl: 'https://x/v1' } },
      configuredModels: [
        {
          configuredModelId: 'keep-1',
          providerId: 'other',
          info: { id: 'keep', displayName: 'Keep' },
        },
      ],
      backends: { chat: { enabledModels: ['keep-1'] } },
      theme: 'obsidian',
    })
    const b = mk('vault-b', '4.1.0', null)
    const cfg = join(home, '.config', 'obsidian')
    mkdirSync(cfg, { recursive: true })
    writeFileSync(
      join(cfg, 'obsidian.json'),
      JSON.stringify({ vaults: { a: { path: a.vault }, b: { path: b.vault } } }),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-obs1234567890',
      model: 'gpt-5.2',
      home,
    }
    const res = applyAgentConfig('obsidian', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('2 个 vault')))
    const da = JSON.parse(readFileSync(join(a.dir, 'data.json'), 'utf8'))
    assert.equal(da.theme, 'obsidian')
    assert.equal(da.providers.other.providerId, 'other')
    assert.equal(da.providers.ihui.baseUrl, 'https://aizhs.top/v1')
    assert.equal(da.providers.ihui.providerId, 'ihui')
    assert.ok(da.configuredModels.some((m) => m.configuredModelId === 'keep-1'))
    const ours = da.configuredModels.find((m) => m.providerId === 'ihui')
    assert.equal(ours.info.id, 'gpt-5.2')
    assert.match(
      ours.configuredModelId,
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    assert.ok(da.backends.chat.enabledModels.includes('keep-1'))
    assert.ok(da.backends.chat.enabledModels.includes(ours.configuredModelId))
    assert.equal(da.defaultModelKey, ours.configuredModelId)
    const db = JSON.parse(readFileSync(join(b.dir, 'data.json'), 'utf8'))
    assert.equal(db.providers.ihui.baseUrl, 'https://aizhs.top/v1')
    const state = readAgentState('obsidian', { home })
    assert.equal(state.model, 'gpt-5.2')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('obsidian', opts).changed, false, '幂等')
    // 换模型:旧自有模型与启用项清掉,Kepts 保留
    const res2 = applyAgentConfig('obsidian', { ...opts, model: 'claude-opus-5-5' })
    assert.equal(res2.changed, true)
    const da2 = JSON.parse(readFileSync(join(a.dir, 'data.json'), 'utf8'))
    assert.equal(da2.configuredModels.filter((m) => m.providerId === 'ihui').length, 1)
    assert.equal(
      da2.configuredModels.find((m) => m.providerId === 'ihui').info.id,
      'claude-opus-5-5',
    )
    assert.ok(!da2.backends.chat.enabledModels.includes(ours.configuredModelId))
    assert.ok(da2.backends.chat.enabledModels.includes('keep-1'))
    // Copilot 3 拒绝
    const c = mk('vault-c', '3.9.0', null)
    writeFileSync(
      join(cfg, 'obsidian.json'),
      JSON.stringify({ vaults: { c: { path: c.vault } } }),
      'utf8',
    )
    const bad = applyAgentConfig('obsidian', opts)
    assert.match(bad.error, /Copilot v3/)
  })
})

test('applyAgentConfig avibe:本地 IPC 新增 source,保留他方 source,回读 config.json,幂等', () => {
  const { spawn } = require('node:child_process')
  const script = `
    const http = require('node:http');
    const port = Number(process.env.AVIBE_FAKE_PORT);
    let calls = [];
    const readBody = (req, cb) => { let b=''; req.on('data', c => b+=c); req.on('end', () => cb(b ? JSON.parse(b) : null)); };
    http.createServer((req, res) => {
      res.setHeader('Content-Type','application/json');
      if (req.headers.authorization !== 'Bearer av-secret') { res.statusCode = 401; return res.end('{}'); }
      if (req.method === 'POST' && req.url === '/internal/model-hub') return readBody(req, (j) => {
        calls.push(j.operation);
        require('node:fs').appendFileSync(process.env.AVIBE_CALLS_FILE, j.operation + '\\n');
        if (j.operation === 'create_source') return res.end(JSON.stringify({ source: { id: 'src-ihui' } }));
        res.end(JSON.stringify({ ok: true }));
      });
      res.statusCode = 404; res.end('{}');
    }).listen(port, '127.0.0.1');
  `
  withTmp((home) => {
    const port = 25300 + Math.floor(Math.random() * 500)
    const dir = join(home, '.avibe')
    mkdirSync(join(dir, 'config'), { recursive: true })
    mkdirSync(join(dir, 'runtime', 'control-ipc'), { recursive: true })
    writeFileSync(
      join(dir, 'runtime', 'control-ipc', 'endpoint.json'),
      JSON.stringify({ port, bearer_token: 'av-secret' }),
      'utf8',
    )
    writeFileSync(
      join(dir, 'config', 'config.json'),
      JSON.stringify({
        model_hub: {
          sources: [
            { id: 'other', vendor: 'openai', display_name: 'Other', base_url: 'https://x/v1' },
          ],
        },
      }),
      'utf8',
    )
    const callsFile = join(home, 'avibe-calls.txt')
    const child = spawn(process.execPath, ['-e', script], {
      env: { ...process.env, AVIBE_FAKE_PORT: String(port), AVIBE_CALLS_FILE: callsFile },
      stdio: 'ignore',
    })
    child.unref()
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-avibe12345678',
        model: 'gpt-5.2',
        home,
      }
      const res = applyAgentConfig('avibe', { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('新增 source')))
      // 模拟 Avibe 运行时把新 source 写入 config.json,他方保留
      const cfg = JSON.parse(readFileSync(join(dir, 'config', 'config.json'), 'utf8'))
      cfg.model_hub.sources.push({
        id: 'src-ihui',
        vendor: 'custom',
        display_name: 'IHUI',
        base_url: 'https://aizhs.top/v1',
      })
      writeFileSync(join(dir, 'config', 'config.json'), JSON.stringify(cfg), 'utf8')
      const state = readAgentState('avibe', { home })
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(applyAgentConfig('avibe', opts).changed, false, '幂等')
      assert.ok(
        readFileSync(callsFile, 'utf8').includes('refresh_source'),
        '已接线时请求 refresh_source',
      )
      assert.ok(cfg.model_hub.sources.some((s) => s.id === 'other'))
      const down = applyAgentConfig('avibe', { ...opts, env: { AVIBE_HOME: join(home, 'nope') } })
      assert.equal(down.changed, false)
      assert.ok(down.notes.some((n) => n.includes('未运行')))
    } finally {
      if (process.platform === 'win32')
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        })
      else child.kill('SIGKILL')
    }
  })
})

test('applyAgentConfig kun:通过 runtime.json 的 admin API connect/select,并回读注册文件,幂等', () => {
  const { spawn } = require('node:child_process')
  const script = `
    const http = require('node:http');
    let state = { revision: 1, providers: [], defaultProviderId: '', defaultModel: '' };
    const port = Number(process.env.KUN_FAKE_PORT);
    const readBody = (req, cb) => { let b=''; req.on('data', c => b+=c); req.on('end', () => cb(b ? JSON.parse(b) : null)); };
    http.createServer((req, res) => {
      res.setHeader('Content-Type','application/json');
      if (req.headers.authorization !== 'Bearer rt-secret') { res.statusCode = 401; return res.end('{}'); }
      if (req.method === 'GET' && req.url === '/v1/model-connections') return res.end(JSON.stringify(state));
      if (req.method === 'POST' && req.url === '/v1/model-connections/connect') return readBody(req, (j) => {
        const p = { id: j.id, name: j.name, kind: j.kind, baseUrl: j.baseUrl, models: j.models, selectedModel: j.selectedModel };
        state.providers.push(p); state.revision += 1;
        if (j.select) { state.defaultProviderId = j.id; state.defaultModel = j.selectedModel; }
        res.end(JSON.stringify(state));
      });
      const m = req.url.match(/^\\/v1\\/model-connections\\/([^/]+)$/);
      if (req.method === 'PATCH' && m) return readBody(req, (j) => {
        const p = state.providers.find((x) => x.id === decodeURIComponent(m[1])); p.models = j.models; state.revision += 1; res.end(JSON.stringify(state));
      });
      if (req.method === 'POST' && req.url === '/v1/model-connections/select') return readBody(req, (j) => {
        const p = state.providers.find((x) => x.id === j.providerId); p.selectedModel = j.model; state.defaultProviderId = j.providerId; state.defaultModel = j.model; state.revision += 1; res.end(JSON.stringify(state));
      });
      res.statusCode = 404; res.end('{}');
    }).listen(port, '127.0.0.1');
  `
  withTmp((home) => {
    const port = 24800 + Math.floor(Math.random() * 500)
    const dir = join(home, '.kun', 'data')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'runtime.json'),
      JSON.stringify({ baseUrl: `http://127.0.0.1:${port}`, runtimeToken: 'rt-secret' }),
      'utf8',
    )
    writeFileSync(
      join(dir, 'model-connections.v2.json'),
      JSON.stringify({ revision: 1, profiles: {}, defaultProviderId: '', defaultModel: '' }),
      'utf8',
    )
    const child = spawn(process.execPath, ['-e', script], {
      env: { ...process.env, KUN_FAKE_PORT: String(port) },
      stdio: 'ignore',
    })
    child.unref()
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-kun12345678',
        model: 'gpt-5.2',
        home,
      }
      const res = applyAgentConfig('kun', { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('id=ihui')))
      // 模拟 Kun 运行时把快照写入注册文件
      writeFileSync(
        join(dir, 'model-connections.v2.json'),
        JSON.stringify({
          revision: 2,
          profiles: {
            ihui: {
              id: 'ihui',
              name: 'IHUI',
              kind: 'http',
              baseUrl: 'https://aizhs.top/v1',
              models: ['gpt-5.2'],
              selectedModel: 'gpt-5.2',
            },
          },
          defaultProviderId: 'ihui',
          defaultModel: 'gpt-5.2',
        }),
        'utf8',
      )
      const state = readAgentState('kun', { home })
      assert.equal(state.model, 'gpt-5.2')
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(applyAgentConfig('kun', opts).changed, false, '幂等')
    } finally {
      if (process.platform === 'win32')
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        })
      else child.kill('SIGKILL')
    }
  })
})

test('applyAgentConfig nowledgemem:本地 API GET/POST config 写 provider=ihui 并激活,幂等', () => {
  const { spawn } = require('node:child_process')
  const script = `
    const http = require('node:http');
    let state = { enabled: false, active_provider: null, providers: {} };
    const port = Number(process.env.FAKE_PORT);
    const readBody = (req, cb) => { let b=''; req.on('data', c => b+=c); req.on('end', () => cb(b ? JSON.parse(b) : null)); };
    http.createServer((req, res) => {
      res.setHeader('Content-Type','application/json');
      if (req.method === 'GET' && req.url === '/remote-llm/config') return res.end(JSON.stringify(state));
      if (req.method === 'POST' && req.url === '/remote-llm/config') return readBody(req, (j) => {
        state.enabled = j.enabled !== false;
        state.active_provider = j.provider;
        state.providers[j.provider] = { id: j.provider, provider_type: j.provider_type, model: j.model, api_base: j.api_base, has_api_key: Boolean(j.api_key) };
        res.end(JSON.stringify({ ok: true }));
      });
      if (req.method === 'POST' && req.url === '/remote-llm/enabled') return readBody(req, (j) => { state.enabled = j.enabled; res.end(JSON.stringify({ ok: true })); });
      res.statusCode = 404; res.end('{}');
    }).listen(port, '127.0.0.1');
  `
  withTmp((home) => {
    const port = 24300 + Math.floor(Math.random() * 500)
    const child = spawn(process.execPath, ['-e', script], {
      env: { ...process.env, FAKE_PORT: String(port) },
      stdio: 'ignore',
    })
    child.unref()
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
      const env = { NMEM_API_URL: `http://127.0.0.1:${port}` }
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-mem12345678',
        model: 'gpt-5.2',
        home,
        env,
      }
      const res = applyAgentConfig('nowledgemem', { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('provider=ihui')))
      const state = readAgentState('nowledgemem', { home, env })
      assert.equal(state.model, 'gpt-5.2')
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(applyAgentConfig('nowledgemem', opts).changed, false, '幂等')
      const res2 = applyAgentConfig('nowledgemem', { ...opts, model: 'claude-opus-5-5' })
      assert.equal(res2.changed, true)
      assert.equal(readAgentState('nowledgemem', { home, env }).model, 'claude-opus-5-5')
      const down = applyAgentConfig('nowledgemem', {
        ...opts,
        env: { NMEM_API_URL: 'http://127.0.0.1:9' },
      })
      assert.equal(down.changed, false)
      assert.ok(down.notes.some((n) => n.includes('未运行或本地 API 无响应')))
    } finally {
      if (process.platform === 'win32')
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        })
      else child.kill('SIGKILL')
    }
  })
})

test('applyAgentConfig alma:本地 REST API 新增/更新 provider 与模型,幂等;未运行时不报错', () => {
  const { spawn } = require('node:child_process')
  const script = `
    const http = require('node:http');
    let providers = [];
    let settings = { theme: 'dark', chat: { defaultModel: 'other:m0', temperature: 0.7 } };
    const port = Number(process.env.FAKE_PORT);
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => body += c);
      req.on('end', () => {
        const json = body ? JSON.parse(body) : null;
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET' && req.url === '/api/settings') return res.end(JSON.stringify(settings));
        if (req.method === 'PUT' && req.url === '/api/settings') { settings = json; return res.end(JSON.stringify(settings)); }
        if (req.method === 'GET' && req.url === '/api/providers') return res.end(JSON.stringify(providers));
        if (req.method === 'POST' && req.url === '/api/providers') { const p = { ...json, enabled: json.enabled !== false, models: [] }; providers.push(p); return res.end(JSON.stringify(p)); }
        const m = req.url.match(/^\\/api\\/providers\\/([^/]+)$/);
        if (req.method === 'PUT' && m) { const p = providers.find((x) => x.id === decodeURIComponent(m[1])); Object.assign(p, json); return res.end(JSON.stringify(p)); }
        const mm = req.url.match(/^\\/api\\/providers\\/([^/]+)\\/models$/);
        if (req.method === 'PUT' && mm) { const p = providers.find((x) => x.id === decodeURIComponent(mm[1])); p.models = json.models; p.availableModels = json.availableModels; return res.end(JSON.stringify(p)); }
        res.statusCode = 404; res.end('{}');
      });
    });
    srv.listen(port, '127.0.0.1');
  `
  withTmp(async (home) => {
    const port = 23800 + Math.floor(Math.random() * 500)
    const child = spawn(process.execPath, ['-e', script], {
      env: { ...process.env, FAKE_PORT: String(port) },
      stdio: 'ignore',
    })
    child.unref()
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
      const env = { ALMA_API_URL: `http://127.0.0.1:${port}` }
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-alma12345678',
        model: 'gpt-5.2',
        home,
        env,
      }
      const res = applyAgentConfig('alma', { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('provider(id=ihui')))
      assert.ok(res.notes.some((n) => n.includes('fast 档未写入')))
      const state = readAgentState('alma', { home, env })
      assert.equal(state.baseUrl, 'https://aizhs.top/v1')
      assert.equal(state.model, 'gpt-5.2')
      assert.equal(applyAgentConfig('alma', opts).changed, false, '幂等')
      const res2 = applyAgentConfig('alma', { ...opts, model: 'claude-opus-5-5' })
      assert.equal(res2.changed, true)
      assert.equal(readAgentState('alma', { home, env }).model, 'claude-opus-5-5')
      // 未运行:返回提示而非报错
      // dry-run 不落盘
      const dryEnv = { ALMA_API_URL: `http://127.0.0.1:${port}` }
      const dryBefore = readAgentState('alma', { home, env: dryEnv })
      const dryRes = applyAgentConfig('alma', {
        ...opts,
        env: dryEnv,
        model: 'claude-sonnet-4-5',
        dryRun: true,
      })
      assert.equal(
        dryRes.notes.some((n) => n.includes('[dry-run]')),
        true,
      )
      assert.deepEqual(
        readAgentState('alma', { home, env: dryEnv }).model,
        dryBefore.model,
        'dry-run 不改默认模型',
      )
      // 默认模型随后由 Alma /api/settings 回读
      const env2 = { ALMA_API_URL: `http://127.0.0.1:${port}` }
      assert.equal(
        readAgentState('alma', { home, env: env2 }).model,
        'claude-opus-5-5',
        'readState 回读 chat.defaultModel',
      )
      const down = applyAgentConfig('alma', {
        ...opts,
        env: { ALMA_API_URL: 'http://127.0.0.1:9' },
      })
      assert.equal(down.changed, false)
      assert.ok(down.notes.some((n) => n.includes('未运行或本地 API 无响应')))
    } finally {
      if (process.platform === 'win32')
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        })
      else child.kill('SIGKILL')
    }
  })
})

test('applyAgentConfig claude-desktop:3p 部署写两处 deploymentMode 与 configLibrary profile/_meta,保留已有键,幂等', () => {
  withTmp((home) => {
    const local = join(home, 'AppData', 'Local')
    mkdirSync(join(local, 'Claude'), { recursive: true })
    writeFileSync(
      join(local, 'Claude', 'claude_desktop_config.json'),
      JSON.stringify({ mcpServers: { x: { command: 'a' } }, deploymentMode: '1p' }),
      'utf8',
    )
    // Windows MSIX 打包版:LocalCache\Local\Claude(-3p),应同批写入
    const pkgCache = join(local, 'Packages', 'Claude_pzs8sxrjxfjjc', 'LocalCache')
    if (process.platform === 'win32') {
      mkdirSync(join(pkgCache, 'Local', 'Claude-3p'), { recursive: true })
      writeFileSync(join(pkgCache, 'Local', 'Claude-3p', 'Local State'), '{}', 'utf8')
      mkdirSync(join(pkgCache, 'Local', 'Claude'), { recursive: true })
      writeFileSync(
        join(pkgCache, 'Local', 'Claude', 'claude_desktop_config.json'),
        JSON.stringify({ deploymentMode: '1p', keep: 'pkg' }),
        'utf8',
      )
    }
    const opts = { gatewayBaseUrl: 'https://aizhs.top', apiKey: 'sk-claude123456', home }
    const res = applyAgentConfig('claude-desktop', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('3p 部署')))
    const c1 = JSON.parse(readFileSync(join(local, 'Claude', 'claude_desktop_config.json'), 'utf8'))
    assert.equal(c1.deploymentMode, '3p')
    assert.equal(c1.mcpServers.x.command, 'a')
    const c3p = JSON.parse(
      readFileSync(join(local, 'Claude-3p', 'claude_desktop_config.json'), 'utf8'),
    )
    assert.equal(c3p.deploymentMode, '3p')
    const lib = join(local, 'Claude-3p', 'configLibrary')
    const prof = JSON.parse(
      readFileSync(join(lib, '00000000-0000-4000-8000-000069687569.json'), 'utf8'),
    )
    assert.equal(prof.inferenceProvider, 'gateway')
    assert.equal(prof.inferenceGatewayBaseUrl, 'https://aizhs.top')
    assert.equal(prof.inferenceGatewayApiKey, 'sk-claude123456')
    assert.equal(prof.inferenceGatewayAuthScheme, 'bearer')
    assert.equal(prof.disableDeploymentModeChooser, true)
    assert.deepEqual(prof.coworkEgressAllowedHosts, ['*'])
    assert.equal(prof.toolSearchEnabled, true)
    const meta = JSON.parse(readFileSync(join(lib, '_meta.json'), 'utf8'))
    assert.equal(meta.appliedId, '00000000-0000-4000-8000-000069687569')
    assert.deepEqual(meta.entries, [{ id: '00000000-0000-4000-8000-000069687569', name: 'IHUI' }])
    const state = readAgentState('claude-desktop', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(state.model, null)
    if (process.platform === 'win32') {
      const pkgConfig = JSON.parse(
        readFileSync(join(pkgCache, 'Local', 'Claude', 'claude_desktop_config.json'), 'utf8'),
      )
      assert.equal(pkgConfig.deploymentMode, '3p', 'MSIX 包内 Claude 也写 deploymentMode')
      assert.equal(pkgConfig.keep, 'pkg', '包内已有键保留')
      const pkg3p = JSON.parse(
        readFileSync(join(pkgCache, 'Local', 'Claude-3p', 'claude_desktop_config.json'), 'utf8'),
      )
      assert.equal(pkg3p.deploymentMode, '3p')
      const pkgProf = JSON.parse(
        readFileSync(
          join(
            pkgCache,
            'Local',
            'Claude-3p',
            'configLibrary',
            '00000000-0000-4000-8000-000069687569.json',
          ),
          'utf8',
        ),
      )
      assert.equal(pkgProf.inferenceGatewayBaseUrl, 'https://aizhs.top')
    }
    assert.equal(applyAgentConfig('claude-desktop', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig pi-desktop:pi.sqlite 写 providers 行 + AES-256-GCM 密钥文件,保留用户 config_json 与 name/enabled,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.pi-desktop')
    mkdirSync(join(dir, 'secrets'), { recursive: true })
    const machineKey = Buffer.alloc(32, 7)
    writeFileSync(join(dir, 'secrets', '.machine-key'), machineKey)
    const DatabaseSync = require('node:sqlite').DatabaseSync
    const db = new DatabaseSync(join(dir, 'pi.sqlite'))
    db.exec(
      `CREATE TABLE providers (id TEXT PRIMARY KEY, name TEXT, vendor_key TEXT, type TEXT, protocol TEXT, api_style TEXT, auth_kind TEXT, base_url TEXT, enabled INTEGER, secret_ref TEXT, default_model_id TEXT, config_json TEXT, created_at INTEGER, updated_at INTEGER, owner_plugin_id TEXT)`,
    )
    db.exec(
      `CREATE TABLE secrets_meta (secret_ref TEXT PRIMARY KEY, owner_kind TEXT, owner_id TEXT, kind TEXT, backend TEXT, updated_at INTEGER)`,
    )
    db.close()
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pidesk123456',
      model: 'gpt-5.2',
      home,
    }
    const res = applyAgentConfig('pi-desktop', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('ihui-gateway')))
    const state = readAgentState('pi-desktop', { home })
    assert.equal(state.model, 'gpt-5.2')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.apiKeyMasked, 'sk-p****3456')
    const db2 = new DatabaseSync(join(dir, 'pi.sqlite'))
    const row = db2.prepare('SELECT * FROM providers WHERE id = ?').get('ihui-gateway')
    assert.equal(row.name, 'IHUI')
    assert.equal(row.vendor_key, 'custom')
    assert.equal(row.api_style, 'chat_completions')
    assert.equal(row.enabled, 1)
    assert.equal(JSON.parse(row.config_json).models[0].id, 'gpt-5.2')
    const meta = db2
      .prepare('SELECT * FROM secrets_meta WHERE secret_ref = ?')
      .get('secret:provider:ihui-gateway:api_key')
    assert.equal(meta.backend, 'file_fallback')
    db2
      .prepare('UPDATE providers SET name = ?, config_json = ? WHERE id = ?')
      .run(
        'Custom Name',
        JSON.stringify({ ...JSON.parse(row.config_json), headers: { 'X-A': '1' } }),
        'ihui-gateway',
      )
    db2.close()
    assert.equal(
      applyAgentConfig('pi-desktop', opts).changed,
      false,
      '幂等(保留用户 name/额外 config 且无其他变化)',
    )
    const res2 = applyAgentConfig('pi-desktop', { ...opts, model: 'claude-opus-5-5' })
    assert.equal(res2.changed, true)
    const db3 = new DatabaseSync(join(dir, 'pi.sqlite'))
    const row2 = db3.prepare('SELECT * FROM providers WHERE id = ?').get('ihui-gateway')
    assert.equal(row2.name, 'Custom Name')
    assert.equal(JSON.parse(row2.config_json).models[0].id, 'claude-opus-5-5')
    assert.equal(JSON.parse(row2.config_json).headers['X-A'], '1')
    db3.close()
    assert.equal(readAgentState('pi-desktop', { home }).model, 'claude-opus-5-5')
  })
})

test('applyAgentConfig 启动命令系(claude-science / dim / cursor-local):不写磁盘,返回带环境变量的启动命令', () => {
  withTmp((home) => {
    const base = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-launch123456',
      model: 'gpt-5.2',
      home,
    }
    const cs = applyAgentConfig('claude-science', base)
    assert.equal(cs.changed, false)
    assert.ok(cs.launchCommand.includes('ANTHROPIC_BASE_URL'))
    assert.ok(cs.launchCommand.includes('https://aizhs.top'))
    assert.ok(cs.launchCommand.includes('claude-science'))
    assert.ok(cs.notes.some((n) => n.includes('不写配置文件')))
    assert.equal(readAgentState('claude-science', { home }).exists, false)

    const dim = applyAgentConfig('dim', base)
    assert.ok(dim.launchCommand.includes('DIM_BASE_URL'))
    assert.ok(dim.launchCommand.includes('https://aizhs.top/v1'))
    assert.ok(dim.launchCommand.includes('DIM_API_FORMAT'))
    assert.ok(dim.launchCommand.includes('openai-compatible'))
    assert.ok(dim.launchCommand.includes('DIM_MODEL'))
    assert.ok(dim.launchCommand.includes('dima'))
    assert.ok(!dim.launchCommand.includes('undefined'))

    const cur = applyAgentConfig('cursor-local', { ...base, fast: true })
    assert.ok(cur.launchCommand.includes('CURSOR_LOCAL_AGENT_BASE_URL'))
    assert.ok(cur.launchCommand.includes('CURSOR_LOCAL_AGENT_API_KEY'))
    assert.ok(cur.launchCommand.includes('cursor-agent'))
    assert.ok(cur.notes.some((n) => n.includes('fast 档未传入')))

    const missing = applyAgentConfig('dim', { ...base, model: undefined })
    assert.equal(missing.launchCommand, null)
    assert.ok(missing.notes.some((n) => n.includes('未生成启动命令')))
  })
})

test('applyAgentConfig devin:只写 agent.model(无网关 endpoint),保留其它字段,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'devin')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify({ theme: 'dark', agent: { name: 'D', model: 'old-model', extra: 1 } }),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-devin1234567890',
      model: 'claude-opus-5-5-high',
      home,
    }
    const res = applyAgentConfig('devin', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('只写入 agent.model')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.theme, 'dark')
    assert.equal(obj.agent.name, 'D')
    assert.equal(obj.agent.extra, 1)
    assert.equal(obj.agent.model, 'claude-opus-5-5-high')
    const state = readAgentState('devin', { home })
    assert.equal(state.model, 'claude-opus-5-5-high')
    assert.equal(state.baseUrl, null)
    assert.equal(applyAgentConfig('devin', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig newmax:newmax.db settings.app 的 providers 维护 id=ihui-gateway,保留用户字段与 providerOrder,补默认序,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.newmax')
    mkdirSync(dir, { recursive: true })
    const dbFile = join(dir, 'newmax.db')
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(dbFile)
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    const seed = {
      theme: 'dark',
      providerId: 'default',
      providers: [
        { id: 'default', name: 'Default', models: ['x'] },
        {
          id: 'ihui-gateway',
          name: '我的网关',
          enabled: false,
          extra: 'keep',
          baseUrl: 'http://old',
          apiFormat: 'openai',
        },
      ],
      legacy: true,
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('app', ?)").run(JSON.stringify(seed))
    db.close()
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-nm1234567890',
      model: 'claude-sonnet',
      home,
    }
    const res = applyAgentConfig('newmax', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('NewMax')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const db2 = new DatabaseSync(dbFile)
    const app = JSON.parse(db2.prepare("SELECT value FROM settings WHERE key = 'app'").get().value)
    db2.close()
    assert.equal(app.theme, 'dark', '其它设置保留')
    assert.equal(app.legacy, true)
    assert.equal(app.providers.length, 2)
    assert.deepEqual(app.providers[0], seed.providers[0], '他方 provider 原样保留')
    const p = app.providers[1]
    assert.equal(p.name, '我的网关', '用户改过的名字保留')
    assert.equal(p.enabled, false, '用户关掉的开关保留')
    assert.equal(p.extra, 'keep', 'NewMax 附加字段保留')
    assert.equal(p.id, 'ihui-gateway')
    assert.equal(p.baseUrl, 'https://aizhs.top', 'Anthropic baseUrl 不带 /v1')
    assert.equal(p.apiKey, 'sk-nm1234567890')
    assert.deepEqual(p.apiKeys, ['sk-nm1234567890'])
    assert.equal(p.apiKeyRotationEnabled, false)
    assert.equal(p.apiKeyField, 'ANTHROPIC_AUTH_TOKEN')
    assert.equal(p.apiFormat, 'anthropic')
    assert.deepEqual(p.models, ['claude-sonnet'])
    assert.deepEqual(p.enabledModels, ['claude-sonnet'])
    assert.deepEqual(
      app.providerOrder,
      ['default', 'ihui-gateway'],
      'providerOrder 补上默认与自有 id',
    )
    const state = readAgentState('newmax', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(state.model, 'claude-sonnet')
    assert.ok(state.apiKeyMasked && state.apiKeyMasked !== 'sk-nm1234567890')
    assert.equal(applyAgentConfig('newmax', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig deeplink 系(Cherry Studio/AionUi/Cindy/Lody):生成导入链接不写盘,Cherry/AionUi/Cindy 按各自格式编码,Lody 只接受本机回环 HTTP', () => {
  withTmp((home) => {
    const opts = { gatewayBaseUrl: 'https://aizhs.top', apiKey: 'sk-link1234567890', home }
    const cherry = applyAgentConfig('cherrystudio', opts)
    assert.equal(cherry.changed, false)
    assert.ok(cherry.importLink.startsWith('cherrystudio://providers/api-keys?v=1&data='))
    assert.ok(cherry.notes.some((n) => n.includes(cherry.importLink)))
    const cherryData = JSON.parse(
      Buffer.from(decodeURIComponent(cherry.importLink.split('data=')[1]), 'base64').toString(
        'utf8',
      ),
    )
    assert.deepEqual(cherryData, {
      id: 'ihui',
      baseUrl: 'https://aizhs.top/v1',
      apiKey: 'sk-link1234567890',
      name: 'IHUI',
      type: 'openai',
    })

    const aion = applyAgentConfig('aionui', opts)
    assert.ok(aion.importLink.startsWith('aionui://add-provider?'))
    const aionQ = new URLSearchParams(aion.importLink.split('?')[1])
    assert.equal(aionQ.get('api_key'), 'sk-link1234567890')
    assert.equal(aionQ.get('base_url'), 'https://aizhs.top/v1')
    assert.equal(aionQ.get('name'), 'IHUI')
    assert.equal(aionQ.get('platform'), 'custom')

    const cindy = applyAgentConfig('cindy', opts)
    assert.ok(cindy.importLink.startsWith('cindy://provider/import?v=1&data='))
    const cindyData = JSON.parse(
      Buffer.from(cindy.importLink.split('data=')[1], 'base64url').toString('utf8'),
    )
    assert.equal(cindyData.kind, 'custom')
    assert.equal(cindyData.name, 'IHUI')
    assert.equal(cindyData.auth.apiKey, 'sk-link1234567890')
    assert.equal(cindyData.endpoints.length, 3)
    assert.equal(cindyData.endpoints[0].baseUrl, 'https://aizhs.top')
    assert.equal(cindyData.endpoints[1].baseUrl, 'https://aizhs.top/v1')

    const lodyPublic = applyAgentConfig('lody', opts)
    assert.equal(lodyPublic.importLink, null)
    assert.ok(lodyPublic.notes.some((n) => n.includes('本机回环')))
    const lodyLocal = applyAgentConfig('lody', { ...opts, gatewayBaseUrl: 'http://127.0.0.1:8805' })
    assert.ok(lodyLocal.importLink.startsWith('lody://provider/import?v=1&data='))
    const lodyData = JSON.parse(
      Buffer.from(lodyLocal.importLink.split('data=')[1], 'base64url').toString('utf8'),
    )
    assert.equal(lodyData.endpoints[0].baseUrl, 'http://127.0.0.1:8805')
    assert.equal(lodyData.endpoints[1].baseUrl, 'http://127.0.0.1:8805/v1')
    assert.equal(lodyData.endpoints[2].baseUrl, 'http://127.0.0.1:8805/v1')
    assert.equal(readAgentState('cherrystudio', { home }).exists, false)
    assert.equal(existsSync(join(home, '.config', 'Cindy', 'cindy.db')), false, 'deeplink 不写盘')
  })
})

test('applyAgentConfig infinitary:写连接文件 providers.ihui(/v1 + 模型),保留他方 provider,不写 Key,提示选择文件并批准,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.ihui-relay', 'infinitary')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'models.json')
    writeFileSync(
      file,
      JSON.stringify({
        providers: { other: { name: 'Other', baseUrl: 'https://x/v1' } },
        extra: 1,
      }),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-inf1234567890',
      model: 'gpt-5',
      home,
    }
    const res = applyAgentConfig('infinitary', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Connection file')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.deepEqual(
      obj.providers.other,
      { name: 'Other', baseUrl: 'https://x/v1' },
      '他方 provider 保留',
    )
    assert.equal(obj.extra, 1)
    assert.equal(obj.providers.ihui.name, 'IHUI')
    assert.equal(obj.providers.ihui.baseUrl, 'https://aizhs.top/v1')
    assert.equal(obj.providers.ihui.api, 'openai-completions')
    assert.equal(obj.providers.ihui.apiKey, undefined, '连接文件不携带 Key')
    assert.deepEqual(obj.providers.ihui.models, [{ id: 'gpt-5', name: 'gpt-5' }])
    const state = readAgentState('infinitary', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'gpt-5')
    assert.equal(applyAgentConfig('infinitary', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig agy:写 ihui-settings.json 覆盖设置(provider=gemini/model=ihui/<模型>/customModels),保留用户模型与字段,不改 settings.json,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.gemini', 'antigravity-cli')
    mkdirSync(dir, { recursive: true })
    const over = join(dir, 'ihui-settings.json')
    const origSettings = join(dir, 'settings.json')
    writeFileSync(origSettings, JSON.stringify({ model: 'user-own', theme: 'dark' }), 'utf8')
    writeFileSync(
      over,
      JSON.stringify({
        modelProvider: 'google',
        kit: 1,
        customModelsConfig: {
          customModels: {
            'user/model': { apiProvider: 'X', modelName: 'u' },
            'ihui/old': { apiProvider: 'API_PROVIDER_GOOGLE_GEMINI', modelName: 'old' },
          },
        },
      }),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-agy1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('agy', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(
      res.notes.some((n) => n.includes('--settings') && n.includes('GOOGLE_GEMINI_BASE_URL')),
    )
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(over, 'utf8'))
    assert.equal(obj.modelProvider, 'gemini')
    assert.equal(obj.model, 'ihui/group/daily')
    assert.equal(obj.kit, 1, '其它字段保留')
    assert.deepEqual(
      obj.customModelsConfig.customModels['user/model'],
      { apiProvider: 'X', modelName: 'u' },
      '用户自定义模型保留',
    )
    assert.equal(obj.customModelsConfig.customModels['ihui/old'], undefined, '旧自有模型清掉')
    assert.deepEqual(obj.customModelsConfig.customModels['ihui/group/daily'], {
      apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
      modelName: 'group/daily',
    })
    assert.equal(
      readFileSync(origSettings, 'utf8'),
      JSON.stringify({ model: 'user-own', theme: 'dark' }),
      '用户 settings.json 不被改写',
    )
    const state = readAgentState('agy', { home })
    assert.equal(state.model, 'ihui/group/daily')
    assert.equal(applyAgentConfig('agy', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig orca:同时接入 Orca 运行的 Codex 与 Claude Code 配置,模型/Key 双落盘,幂等', () => {
  withTmp((home) => {
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-orca1234567890',
      model: 'gpt-5-codex',
      home,
    }
    const res = applyAgentConfig('orca', opts)
    assert.equal(res.changed, true)
    assert.equal(res.agent, 'orca')
    assert.equal(res.after.agent, 'orca')
    assert.ok(res.notes.some((n) => n.includes('Orca')))
    assert.ok(res.notes.some((n) => n.includes('[Codex]')))
    assert.ok(res.notes.some((n) => n.includes('[Claude Code]')))
    const codexToml = readFileSync(join(home, '.codex', 'config.toml'), 'utf8')
    assert.match(codexToml, /model\s*=\s*"gpt-5-codex"/)
    const claude = JSON.parse(readFileSync(join(home, '.claude', 'settings.json'), 'utf8'))
    assert.equal(claude.model, 'gpt-5-codex')
    assert.equal(claude.env.ANTHROPIC_API_KEY, 'sk-orca1234567890')
    const state = readAgentState('orca', { home })
    assert.equal(state.agent, 'orca')
    assert.equal(state.model, 'gpt-5-codex')
    assert.equal(applyAgentConfig('orca', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig copilot-app:data.db 写 model_providers(id=magpie,Authorization 头) + provider_models,保留他方 provider 与用户自加模型,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.copilot')
    mkdirSync(dir, { recursive: true })
    const dbFile = join(dir, 'data.db')
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(dbFile)
    db.exec(
      `CREATE TABLE model_providers (id TEXT PRIMARY KEY, name TEXT, type TEXT, settings_json TEXT, account_id TEXT, created_at TEXT, updated_at TEXT)`,
    )
    db.exec(
      `CREATE TABLE provider_models (id TEXT PRIMARY KEY, provider_id TEXT, model_id TEXT, wire_model TEXT, display_name TEXT, max_prompt_tokens INTEGER, max_output_tokens INTEGER, wire_api_override TEXT, supported_reasoning_efforts TEXT, supports_vision INTEGER, updated_at TEXT)`,
    )
    db.prepare(
      'INSERT INTO model_providers (id, name, type, settings_json) VALUES (?, ?, ?, ?)',
    ).run('other', 'Other', 'custom', '{"baseUrl":"https://x"}')
    db.prepare(
      'INSERT INTO model_providers (id, name, type, settings_json) VALUES (?, ?, ?, ?)',
    ).run(
      'magpie',
      'my-copilot',
      'custom',
      JSON.stringify({
        baseUrl: 'http://old/v1',
        keepMe: 1,
        headersJson: JSON.stringify({ 'X-Custom': '1', authorization: 'Bearer stale' }),
      }),
    )
    db.prepare(
      'INSERT INTO provider_models (id, provider_id, model_id, display_name, supports_vision) VALUES (?, ?, ?, ?, ?)',
    ).run('user-uuid', 'magpie', 'user-model', 'User Model', 1)
    db.close()
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-copilot123456',
      model: 'claude-sonnet',
      home,
    }
    const res = applyAgentConfig('copilot-app', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('GitHub Copilot App')))
    const db2 = new DatabaseSync(dbFile)
    const row = db2
      .prepare('SELECT name, type, settings_json FROM model_providers WHERE id = ?')
      .get('magpie')
    const other = db2.prepare('SELECT settings_json FROM model_providers WHERE id = ?').get('other')
    const models = db2
      .prepare(
        'SELECT id, model_id, display_name FROM provider_models WHERE provider_id = ? ORDER BY id',
      )
      .all('magpie')
    db2.close()
    assert.equal(other.settings_json, '{"baseUrl":"https://x"}', '他方 provider 保留')
    assert.equal(row.name, 'my-copilot', '用户改过的 provider 名保留')
    const settings = JSON.parse(row.settings_json)
    assert.equal(settings.baseUrl, 'https://aizhs.top/v1')
    assert.equal(settings.wireApi, 'completions')
    assert.equal(settings.authKind, 'none')
    assert.equal(settings.keepMe, 1, '其它 settings 字段保留')
    const headers = JSON.parse(settings.headersJson)
    assert.equal(headers.Authorization, 'Bearer sk-copilot123456')
    assert.equal(headers['X-Custom'], '1', '自定义头保留')
    assert.equal(headers.authorization, undefined, '旧小写 authorization 被统一成 Authorization')
    assert.deepEqual(
      models.map((m) => m.id),
      ['magpie:claude-sonnet', 'user-uuid'],
      '自有模型追加且用户模型保留',
    )
    assert.equal(models[0].display_name, 'claude-sonnet')
    const state = readAgentState('copilot-app', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, 'claude-sonnet')
    assert.ok(state.apiKeyMasked && state.apiKeyMasked !== 'sk-copilot123456')
    assert.equal(applyAgentConfig('copilot-app', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig wox:在 wox.db 的 wox_settings.AIProviders 中维护 Name=magpie 的 Host/ApiKey,保留他方 provider 字段,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.wox', 'wox-user')
    mkdirSync(dir, { recursive: true })
    const dbFile = join(dir, 'wox.db')
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(dbFile)
    db.exec('CREATE TABLE wox_settings (key TEXT PRIMARY KEY, value TEXT)')
    const seed = [
      { Name: 'openai', Alias: 'mine', ApiKey: 'sk-user', Host: 'https://api.openai.com/v1' },
      {
        Name: 'magpie',
        Alias: '',
        ApiKey: 'old-key',
        Host: 'http://127.0.0.1:3425/v1',
        ReasoningEffort: 'high',
      },
    ]
    db.prepare('INSERT INTO wox_settings (key, value) VALUES (?, ?)').run(
      'AIProviders',
      JSON.stringify(seed),
    )
    db.close()
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top/',
      apiKey: 'sk-wox1234567890',
      model: 'gpt-5',
      home,
    }
    const res = applyAgentConfig('wox', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Wox')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const db2 = new DatabaseSync(dbFile)
    const row = db2.prepare('SELECT value FROM wox_settings WHERE key = ?').get('AIProviders')
    db2.close()
    const list = JSON.parse(row.value)
    assert.equal(list.length, 2, '不新增也不丢他方 provider')
    assert.deepEqual(list[0], seed[0], '他方 provider 原样保留')
    assert.equal(list[1].Name, 'magpie')
    assert.equal(list[1].ApiKey, 'sk-wox1234567890')
    assert.equal(list[1].Host, 'https://aizhs.top/v1')
    assert.equal(list[1].ReasoningEffort, 'high', 'magpie 条目的其它字段逐字节保留')
    const state = readAgentState('wox', { home })
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.model, null)
    assert.ok(state.apiKeyMasked && state.apiKeyMasked !== 'sk-wox1234567890')
    assert.equal(applyAgentConfig('wox', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig openchamber:偏好与 settings 双写 defaultModel=ihui/<model>,保留用户字段与项目默认模型,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'openchamber')
    mkdirSync(dir, { recursive: true })
    const prefsFile = join(dir, 'preferences.json')
    const settingsFile = join(dir, 'settings.json')
    writeFileSync(
      prefsFile,
      JSON.stringify(
        {
          version: 1,
          fields: {
            defaultModel: { value: 'ihui/old', updatedAt: 1 },
            defaultVariant: { value: 'high', updatedAt: 1 },
            theme: { value: 'dark', updatedAt: 1 },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      settingsFile,
      JSON.stringify(
        {
          defaultModel: 'ihui/old',
          defaultVariant: 'high',
          projects: [{ label: 'p1', path: '/x', defaultModel: 'ihui/proj' }],
          other: true,
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-oc1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openchamber', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('OpenChamber')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const prefs = JSON.parse(readFileSync(prefsFile, 'utf8'))
    assert.equal(prefs.version, 1)
    assert.equal(prefs.fields.defaultModel.value, 'ihui/group/daily')
    assert.ok(typeof prefs.fields.defaultModel.updatedAt === 'number')
    assert.equal(prefs.fields.defaultVariant, undefined, '旧模型 variant 清掉')
    assert.equal(prefs.fields.theme.value, 'dark', '用户偏好保留')
    const settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
    assert.equal(settings.defaultModel, 'ihui/group/daily')
    assert.equal(settings.defaultVariant, undefined)
    assert.equal(settings.other, true, '其它设置保留')
    assert.deepEqual(
      settings.projects,
      [{ label: 'p1', path: '/x', defaultModel: 'ihui/proj' }],
      '项目默认模型保留',
    )
    const state = readAgentState('openchamber', { home })
    assert.equal(state.model, 'ihui/group/daily')
    assert.equal(applyAgentConfig('openchamber', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig kiro-crew:config.json 设 acp_backend/member_acp_backend=opencode,保留其它配置;config.local.json 锁定 acp_backend 时拒绝覆盖;幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.kiro', 'crew')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          agent: { acp_backend: 'claude', member_acp_backend: 'kas', name: 'mine' },
          ui: { theme: 'x' },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-kc1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('kiro-crew', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Kiro Crew')))
    assert.ok(res.notes.some((n) => n.includes('opencode')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.ui.theme, 'x', '其它顶层保留')
    assert.equal(obj.agent.name, 'mine', 'agent 其它字段保留')
    assert.equal(obj.agent.acp_backend, 'opencode')
    assert.equal(obj.agent.member_acp_backend, 'opencode')
    assert.equal(applyAgentConfig('kiro-crew', opts).changed, false, '幂等')
    // config.local.json 锁定 acp_backend 时拒绝覆盖
    writeFileSync(
      join(dir, 'config.local.json'),
      JSON.stringify({ agent: { acp_backend: 'claude' } }, null, 2),
      'utf8',
    )
    writeFileSync(
      file,
      JSON.stringify({ agent: { acp_backend: 'codex', name: 'mine' } }, null, 2),
      'utf8',
    )
    const before = readFileSync(file, 'utf8')
    const res2 = applyAgentConfig('kiro-crew', opts)
    assert.equal(res2.changed, false)
    assert.ok(res2.notes.some((n) => n.includes('config.local.json')))
    assert.equal(readFileSync(file, 'utf8'), before)
  })
})

test('applyAgentConfig paseo:~/.paseo/config.json 的 agents.providers.claude.additionalModels 写 IHUI 标记模型,保留用户条目与其它配置,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.paseo')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          agents: {
            providers: {
              claude: {
                enabled: true,
                additionalModels: [
                  { id: 'user-model', label: 'User', description: 'mine' },
                  { id: 'old-ihui', label: 'Old', description: 'Via IHUI' },
                ],
              },
              codex: { enabled: false },
            },
          },
          theme: 'dark',
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pas1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('paseo', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Paseo')))
    assert.ok(res.notes.some((n) => n.includes('Claude Code')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它顶层保留')
    assert.equal(obj.agents.providers.codex.enabled, false, '他方 provider 保留')
    const claude = obj.agents.providers.claude
    assert.equal(claude.enabled, true)
    assert.deepEqual(claude.additionalModels, [
      { id: 'user-model', label: 'User', description: 'mine' },
      { id: 'group/daily', label: 'group/daily', description: 'Via IHUI' },
    ])
    const state = readAgentState('paseo', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(applyAgentConfig('paseo', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig pencil:~/.pencil/models.json 写 Pi 格式 providers.ihui,保留他方 provider,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.pencil')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'models.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          providers: {
            mine: {
              baseUrl: 'https://m.example/v1',
              api: 'openai-completions',
              models: [{ id: 'm' }],
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pen1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('pencil', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Pencil')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.providers.mine.baseUrl, 'https://m.example/v1', '他方 provider 保留')
    const e = obj.providers.ihui
    assert.equal(e.baseUrl, 'https://aizhs.top/v1')
    assert.equal(e.api, 'openai-completions')
    assert.equal(e.apiKey, 'sk-pen1234567890')
    assert.equal(e.headers['X-IHUI-Fast-Mode'], '1')
    assert.deepEqual(e.models, [
      {
        id: 'group/daily',
        name: 'group/daily',
        contextWindow: 128000,
        maxTokens: 16384,
        input: ['text'],
      },
    ])
    const state = readAgentState('pencil', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('pencil', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig cline-cli:providers.json/models.json 接入 openai-compatible 槽并同步可选 globalState/secrets,保留他方 provider,幂等', () => {
  withTmp((home) => {
    const data = join(home, '.cline', 'data')
    mkdirSync(join(data, 'settings'), { recursive: true })
    const providersFile = join(data, 'settings', 'providers.json')
    const modelsFile = join(data, 'settings', 'models.json')
    writeFileSync(
      providersFile,
      JSON.stringify(
        {
          version: 1,
          modes: {},
          lastUsedProvider: 'mine',
          providers: { mine: { settings: { provider: 'mine', model: 'm' } } },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      modelsFile,
      JSON.stringify(
        {
          version: 1,
          providers: { mine: { provider: { name: 'mine' }, models: { m: { id: 'm' } } } },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      join(data, 'globalState.json'),
      JSON.stringify({ actModeApiProvider: 'mine', other: 1 }, null, 2),
      'utf8',
    )
    writeFileSync(join(data, 'secrets.json'), JSON.stringify({ otherKey: 'x' }, null, 2), 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-cc1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('cline-cli', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('Cline (CLI)')))
    const prov = JSON.parse(readFileSync(providersFile, 'utf8'))
    assert.equal(prov.lastUsedProvider, 'openai-compatible')
    assert.equal(prov.providers.mine.settings.model, 'm', '他方 provider 保留')
    const s = prov.providers['openai-compatible'].settings
    assert.equal(s.provider, 'openai-compatible')
    assert.equal(s.baseUrl, 'https://aizhs.top/v1')
    assert.equal(s.apiKey, 'sk-cc1234567890')
    assert.equal(s.model, 'group/daily')
    assert.equal(s.headers['User-Agent'], 'cline')
    assert.equal(s.headers['X-IHUI-Fast-Mode'], '1')
    const md = JSON.parse(readFileSync(modelsFile, 'utf8'))
    assert.equal(md.providers.mine.provider.name, 'mine', '他方模型表保留')
    const mp = md.providers['openai-compatible']
    assert.deepEqual(mp.provider, {
      name: 'IHUI',
      baseUrl: 'https://aizhs.top/v1',
      defaultModelId: 'group/daily',
    })
    assert.deepEqual(mp.models['group/daily'], {
      id: 'group/daily',
      name: 'group/daily',
      capabilities: ['streaming', 'tools'],
    })
    const st = JSON.parse(readFileSync(join(data, 'globalState.json'), 'utf8'))
    assert.equal(st.other, 1)
    assert.equal(st.actModeApiProvider, 'openai')
    assert.equal(st.planModeApiProvider, 'openai')
    assert.equal(st.actModeOpenAiModelId, 'group/daily')
    assert.equal(st.planModeOpenAiModelId, 'group/daily')
    assert.equal(st.openAiBaseUrl, 'https://aizhs.top/v1')
    const sec = JSON.parse(readFileSync(join(data, 'secrets.json'), 'utf8'))
    assert.equal(sec.otherKey, 'x', '他方秘密保留')
    assert.equal(sec.openAiApiKey, 'sk-cc1234567890')
    const state = readAgentState('cline-cli', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(state.fast, true)
    assert.equal(applyAgentConfig('cline-cli', { ...opts, fast: true }).changed, false, '幂等')
    // fast=false 时移除 fast 请求头
    const res2 = applyAgentConfig('cline-cli', { ...opts, fast: false })
    assert.equal(res2.changed, true)
    const prov2 = JSON.parse(readFileSync(providersFile, 'utf8'))
    assert.equal(
      prov2.providers['openai-compatible'].settings.headers['X-IHUI-Fast-Mode'],
      undefined,
    )
    assert.equal(readAgentState('cline-cli', { home }).fast, false)
  })
})

test('applyAgentConfig air/air-ide:acp.json 注册 IHUI ACP 代理并写 ihui-opencode.json,保留他方代理与 OpenCode 配置,幂等', () => {
  for (const id of ['air', 'air-ide']) {
    withTmp((home) => {
      const target =
        id === 'air-ide'
          ? join(home, '.jetbrains', 'acp.json')
          : join(home, '.config', 'JetBrains', 'Air', 'acp.json')
      mkdirSync(dirname(target), { recursive: true })
      const ocFile = join(dirname(target), 'ihui-opencode.json')
      writeFileSync(
        target,
        JSON.stringify(
          { agent_servers: { Mine: { command: 'my-agent', args: [] } }, other: 1 },
          null,
          2,
        ),
        'utf8',
      )
      writeFileSync(
        ocFile,
        JSON.stringify(
          { provider: { mine: { options: { baseURL: 'https://m.example/v1' } } }, plugin: ['x'] },
          null,
          2,
        ),
        'utf8',
      )
      const opts = {
        gatewayBaseUrl: 'https://aizhs.top',
        apiKey: 'sk-air1234567890',
        model: 'group/daily',
        home,
      }
      assert.equal(
        readAgentState(id, { home }).label,
        id === 'air' ? 'JetBrains Air' : 'Air (JetBrains IDEs)',
      )
      const res = applyAgentConfig(id, { ...opts, fast: true })
      assert.equal(res.changed, true)
      assert.ok(res.notes.some((n) => n.includes('OpenCode')))
      assert.ok(res.notes.some((n) => n.includes('fast')))
      const acp = JSON.parse(readFileSync(target, 'utf8'))
      assert.equal(acp.other, 1, '他方顶层保留')
      assert.equal(acp.agent_servers.Mine.command, 'my-agent', '他方代理保留')
      assert.deepEqual(acp.agent_servers.IHUI, {
        command: 'opencode',
        args: ['acp'],
        env: { OPENCODE_CONFIG: ocFile },
      })
      const oc = JSON.parse(readFileSync(ocFile, 'utf8'))
      assert.deepEqual(oc.plugin, ['x'], 'OpenCode 自有顶层保留')
      assert.equal(oc.provider.mine.options.baseURL, 'https://m.example/v1', '他方 provider 保留')
      assert.equal(oc.provider.ihui.npm, '@ai-sdk/openai-compatible')
      assert.equal(oc.provider.ihui.name, 'IHUI')
      assert.equal(oc.provider.ihui.options.baseURL, 'https://aizhs.top/v1')
      assert.equal(oc.provider.ihui.options.apiKey, 'sk-air1234567890')
      assert.deepEqual(oc.provider.ihui.models, { 'group/daily': { name: 'group/daily' } })
      assert.deepEqual(oc.enabled_providers, ['ihui'])
      assert.equal(oc.model, 'ihui/group/daily')
      assert.equal(oc.small_model, 'ihui/group/daily')
      assert.equal(oc.$schema, 'https://opencode.ai/config.json')
      const state = readAgentState(id, { home })
      assert.equal(state.model, 'group/daily')
      assert.equal(state.baseUrl, 'https://aizhs.top')
      assert.equal(applyAgentConfig(id, opts).changed, false, '幂等')
    })
  }
})

test('applyAgentConfig openmausbot:config.json 写 instances.ihui(Claude 端点),保留其他引擎与自有字段;无 instances 时拒绝改写;幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.openmausbot')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          theme: 'dark',
          instances: {
            mine: { driver: 'claudeAgent', displayName: 'mine' },
            ihui: {
              driver: 'claudeAgent',
              displayName: 'IHUI',
              color: '#123456',
              config: { cli: 'C:/claude.exe', endpointModels: ['old'] },
              environment: { MY_FLAG: '1', ANTHROPIC_BASE_URL: 'https://old.example' },
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top/v1',
      apiKey: 'sk-omb1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('openmausbot', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('OpenMausBot')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.theme, 'dark', '其它顶层字段保留')
    assert.equal(obj.instances.mine.displayName, 'mine', '他方引擎保留')
    const inst = obj.instances.ihui
    assert.equal(inst.driver, 'claudeAgent')
    assert.equal(inst.access, 'custom')
    assert.equal(inst.displayName, 'IHUI')
    assert.equal(inst.color, '#123456', '自有字段保留')
    assert.equal(inst.config.cli, 'C:/claude.exe', 'CLI 路径保留')
    assert.deepEqual(inst.config.endpointModels, ['group/daily'])
    assert.equal(inst.config.requireApiKey, true)
    assert.equal(inst.config.configDir, join(dir, 'providers', 'ihui'))
    assert.equal(inst.environment.ANTHROPIC_BASE_URL, 'https://aizhs.top')
    assert.equal(inst.environment.ANTHROPIC_AUTH_TOKEN, 'sk-omb1234567890')
    assert.equal(inst.environment.ANTHROPIC_API_KEY, 'sk-omb1234567890')
    assert.equal(inst.environment.ANTHROPIC_MODEL, 'group/daily')
    assert.equal(inst.environment.MY_FLAG, '1', '自有环境变量保留')
    const state = readAgentState('openmausbot', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('openmausbot', opts).changed, false, '幂等')
    // 无 instances 映射时拒绝改写,避免抹掉默认引擎
    writeFileSync(file, JSON.stringify({ theme: 'dark' }, null, 2), 'utf8')
    const before = readFileSync(file, 'utf8')
    assert.equal(applyAgentConfig('openmausbot', opts).changed, false)
    assert.equal(readFileSync(file, 'utf8'), before)
  })
})

test('applyAgentConfig t3-code:userdata/settings.json 写 providerInstances.ihui(Claude Agent 驱动),保留他方实例与自有环境变量,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.t3', 'userdata')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'settings.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          providerInstances: {
            mine: { driver: 'codex', displayName: 'mine' },
            ihui: {
              driver: 'claudeAgent',
              displayName: 'IHUI',
              config: { homePath: 'C:/Users/x/.claude' },
              environment: [{ name: 'MY_FLAG', value: '1', sensitive: false }],
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top/v1',
      apiKey: 'sk-t31234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('t3-code', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('T3 Code')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.providerInstances.mine.driver, 'codex', '他方实例保留')
    const inst = obj.providerInstances.ihui
    assert.equal(inst.driver, 'claudeAgent')
    assert.equal(inst.displayName, 'IHUI')
    assert.equal(inst.enabled, true)
    assert.equal(inst.config.homePath, 'C:/Users/x/.claude', '自有配置保留')
    assert.deepEqual(inst.config.customModels, [{ slug: 'group/daily', name: 'group/daily' }])
    const env = Object.fromEntries(inst.environment.map((e) => [e.name, e.value]))
    assert.equal(env.ANTHROPIC_BASE_URL, 'https://aizhs.top')
    assert.equal(env.ANTHROPIC_AUTH_TOKEN, 'sk-t31234567890')
    assert.equal(env.MY_FLAG, '1', '自有环境变量保留')
    const state = readAgentState('t3-code', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('t3-code', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig deeptutor:model_catalog.json 写 llm-profile-ihui 并设为当前,保留他方 profile 与其它服务,幂等', () => {
  withTmp((home) => {
    const dir = join(home, '.config', 'Open DeepTutor', 'workspace', 'data', 'user', 'settings')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'model_catalog.json')
    writeFileSync(
      file,
      JSON.stringify(
        {
          services: {
            llm: {
              active_profile_id: 'llm-profile-mine',
              active_model_id: 'llm-model-mine',
              profiles: [
                {
                  id: 'llm-profile-mine',
                  name: 'mine',
                  binding: 'custom',
                  base_url: 'https://m.example/v1',
                  api_key: 'x',
                  api_format: 'openai_chat',
                  models: [{ id: 'llm-model-mine', name: 'm', model: 'm' }],
                },
              ],
            },
            embedding: { active_profile_id: 'emb-mine', profiles: [] },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-dt1234567890',
      model: 'group/daily',
      home,
    }
    const res = applyAgentConfig('deeptutor', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('DeepTutor')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const obj = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(obj.services.embedding.active_profile_id, 'emb-mine', 'embedding 设置保留')
    const llm = obj.services.llm
    assert.equal(llm.active_profile_id, 'llm-profile-ihui')
    assert.equal(llm.active_model_id, 'llm-model-ihui')
    assert.ok(
      llm.profiles.some((p) => p.id === 'llm-profile-mine'),
      '他方 profile 保留',
    )
    const p = llm.profiles.find((x) => x.id === 'llm-profile-ihui')
    assert.equal(p.name, 'IHUI')
    assert.equal(p.binding, 'custom')
    assert.equal(p.base_url, 'https://aizhs.top/v1')
    assert.equal(p.api_key, 'sk-dt1234567890')
    assert.equal(p.api_format, 'openai_chat')
    assert.equal(p.wire_api, 'chat_completions')
    assert.deepEqual(p.models, [
      { id: 'llm-model-ihui', name: 'group/daily', model: 'group/daily' },
    ])
    const state = readAgentState('deeptutor', { home })
    assert.equal(state.model, 'group/daily')
    assert.equal(state.baseUrl, 'https://aizhs.top')
    assert.equal(applyAgentConfig('deeptutor', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig dsh-desktop:profiles/desktop/cordis.patch.yml 写 llm-pi-ai.providers.ihui 与 agent-default-model,保留其它补丁行/他方 provider/effort,Key 落 .env 与 .credentials.yaml,幂等', () => {
  withTmp((home) => {
    const dir = join(home, 'dsh-desktop-home')
    const patch = join(dir, 'profiles', 'desktop', 'cordis.patch.yml')
    mkdirSync(dirname(patch), { recursive: true })
    const original = [
      '# 用户自己的补丁',
      '- id: some-plugin',
      '  config:',
      '    foo: bar',
      '',
      '- id: llm-pi-ai',
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      '  config:',
      '    providers:',
      '      other:',
      '        baseURL: "https://other.example/v1"',
      '        apiKeyEnv: OTHER_KEY',
      '        models:',
      '          - id: "other-model"',
      '',
      '- id: agent-default-model',
      '  config:',
      '    provider: other',
      '    model: "other-model"',
      '    effort: high',
      '',
    ].join('\n')
    writeFileSync(patch, original, 'utf8')
    const env = { DSH_DESKTOP_HOME: dir }
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-dsh12345678',
      model: 'claude-opus-5-5',
      home,
      env,
    }
    const res = applyAgentConfig('dsh-desktop', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const next = readFileSync(patch, 'utf8')
    assert.match(next, /^# 用户自己的补丁$/m, '头部注释保留')
    assert.match(next, /- id: some-plugin\n  config:\n    foo: bar/, '其它补丁行保留')
    assert.match(
      next,
      /other:\n        baseURL: "https:\/\/other\.example\/v1"\n        apiKeyEnv: OTHER_KEY/,
      '他方 provider 保留',
    )
    assert.match(
      next,
      /ihui:\n        displayName: IHUI\n        apiKeyEnv: IHUI_API_KEY\n        api: openai-completions\n        baseURL: "https:\/\/aizhs\.top\/v1"/,
    )
    assert.match(
      next,
      /- id: agent-default-model\n  config:\n    provider: ihui\n    model: "claude-opus-5-5"\n    effort: high/,
      '保留 effort 且默认指向 IHUI',
    )
    assert.equal(
      readFileSync(join(dir, '.env'), 'utf8').includes('IHUI_API_KEY=sk-dsh12345678'),
      true,
    )
    assert.match(
      readFileSync(join(dir, '.credentials.yaml'), 'utf8'),
      /refs:\n  IHUI_API_KEY: "sk-dsh12345678"/,
    )
    const state = readAgentState('dsh-desktop', { home, env })
    assert.equal(state.model, 'claude-opus-5-5')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('dsh-desktop', opts).changed, false, '幂等')
    const res2 = applyAgentConfig('dsh-desktop', { ...opts, model: 'claude-sonnet-5-5' })
    assert.equal(res2.changed, true)
    const next2 = readFileSync(patch, 'utf8')
    assert.equal((next2.match(/^\s*ihui:\s*$/gm) || []).length, 1, '不重复追加 ihui provider')
    assert.match(next2, /- id: "claude-sonnet-5-5"\n            name: "claude-sonnet-5-5"/)
    assert.match(next2, /    model: "claude-sonnet-5-5"/)
    assert.equal(readAgentState('dsh-desktop', { home, env }).model, 'claude-sonnet-5-5')
  })
})

test('applyAgentConfig dsbot:locations.json 指定数据目录,profiles/ds-bot/cordis.patch.yml 写网关路由与默认模型,保留他方配置,幂等', () => {
  withTmp((home) => {
    const shellData = join(home, 'DS Bot Shell')
    const dataDir = join(home, 'dsbot-data')
    mkdirSync(shellData, { recursive: true })
    mkdirSync(join(dataDir, 'profiles', 'ds-bot'), { recursive: true })
    writeFileSync(join(shellData, 'locations.json'), JSON.stringify({ dataDir }), 'utf8')
    const env = { DS_BOT_SHELL_DATA: shellData }
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-dsbot123456',
      model: 'gpt-5.2',
      home,
      env,
    }
    const res = applyAgentConfig('dsbot', { ...opts, dryRun: true })
    assert.equal(res.changed, true)
    assert.equal(
      existsSync(join(dataDir, 'profiles', 'ds-bot', 'cordis.patch.yml')),
      false,
      'dry-run 不落盘',
    )
    const applied = applyAgentConfig('dsbot', opts)
    assert.equal(applied.changed, true)
    const patch = join(dataDir, 'profiles', 'ds-bot', 'cordis.patch.yml')
    const text = readFileSync(patch, 'utf8')
    assert.match(
      text,
      /- id: llm-pi-ai\n  name: "@deepseek-ai\/dsh-llm-pi-ai"\n  config:\n    providers:\n      ihui:\n        displayName: IHUI\n        apiKeyEnv: IHUI_API_KEY\n        api: openai-completions\n        baseURL: "https:\/\/aizhs\.top\/v1"/,
    )
    assert.match(
      text,
      /- id: agent-default-model\n  config:\n    provider: ihui\n    model: "gpt-5\.2"/,
    )
    assert.equal(
      readFileSync(join(dataDir, '.env'), 'utf8').includes('IHUI_API_KEY=sk-dsbot123456'),
      true,
    )
    const state = readAgentState('dsbot', { home, env })
    assert.equal(state.model, 'gpt-5.2')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('dsbot', opts).changed, false, '幂等')
  })
})

test('applyAgentConfig aside:按 accounts.json 当前账户写 models.json 的 providers.ihui 与 settings.json 的 defaultModel,保留他方 provider 与设置,幂等', () => {
  withTmp((home) => {
    const root = join(home, '.aside')
    const dir = join(root, 'u', '1')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(root, 'accounts.json'),
      JSON.stringify({
        currentAccountId: 1,
        accounts: [
          { id: 1, provider: 'google' },
          { id: 0, provider: 'anonymous' },
        ],
      }),
      'utf8',
    )
    writeFileSync(
      join(dir, 'models.json'),
      JSON.stringify(
        {
          providers: {
            other: {
              api: 'openai-completions',
              baseUrl: 'https://other.example/v1',
              apiKey: 'x',
              models: [{ id: 'other-model', name: 'Other' }],
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    )
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify(
        {
          theme: 'dark',
          defaultModel: { provider: 'other', modelId: 'other-model', thinkingLevel: 'high' },
          modelCategories: { fast: { provider: 'other', modelId: 'other-model' } },
        },
        null,
        2,
      ),
      'utf8',
    )
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-aside12345678',
      model: 'gpt-5.2',
      home,
    }
    const res = applyAgentConfig('aside', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const models = JSON.parse(readFileSync(join(dir, 'models.json'), 'utf8'))
    assert.equal(models.providers.other.baseUrl, 'https://other.example/v1', '他方 provider 保留')
    assert.deepEqual(models.providers.ihui, {
      api: 'openai-completions',
      baseUrl: 'https://aizhs.top/v1',
      apiKey: 'sk-aside12345678',
      models: [{ id: 'gpt-5.2', name: 'gpt-5.2' }],
    })
    const settings = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8'))
    assert.equal(settings.theme, 'dark', '其它设置保留')
    assert.deepEqual(
      settings.modelCategories.fast,
      { provider: 'other', modelId: 'other-model' },
      '分类模型保留',
    )
    assert.equal(settings.defaultModel.provider, 'ihui')
    assert.equal(settings.defaultModel.modelId, 'gpt-5.2')
    assert.equal(settings.defaultModel.thinkingLevel, 'high', '选中模型附带的思考等级保留')
    const state = readAgentState('aside', { home })
    assert.equal(state.model, 'gpt-5.2')
    assert.equal(state.baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('aside', opts).changed, false, '幂等')
    const res2 = applyAgentConfig('aside', { ...opts, model: 'claude-opus-5-5' })
    assert.equal(res2.changed, true)
    assert.equal(readAgentState('aside', { home }).model, 'claude-opus-5-5')
    const models2 = JSON.parse(readFileSync(join(dir, 'models.json'), 'utf8'))
    assert.equal(models2.providers.ihui.models.length, 1, '自有 provider 模型列表不重复堆积')
  })
})

test('applyAgentConfig shelley:未运行或 socket 不存在时返回提示不报错,readAgentState 为空', () => {
  withTmp((home) => {
    const env = { SHELLEY_SOCKET: join(home, 'nope.sock') }
    const state = readAgentState('shelley', { home, env })
    assert.equal(state.exists, false)
    const res = applyAgentConfig('shelley', {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-sh12345678',
      model: 'gpt-5.2',
      home,
      env,
      fast: true,
    })
    assert.equal(res.changed, false)
    assert.equal(res.error, undefined)
    assert.ok(res.notes.some((n) => n.includes('Shelley 未运行或 socket 不存在')))
    assert.ok(res.notes.some((n) => n.includes('fast')))
    assert.equal(res.path, join(home, 'nope.sock'))
  })
})

const FAKE_DEFAULTS_SOURCE = `
const fs = require('fs');
const file = process.env.FAKE_DEFAULTS_STATE;
const db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const [cmd, domain, key, type, val] = process.argv.slice(2);
if (cmd === 'export') {
  const data = db[domain] || {};
  let xml = '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>';
  for (const [k, v] of Object.entries(data)) {
    xml += '<key>' + k + '</key><data>' + Buffer.from(String(v), 'utf8').toString('base64') + '</data>';
  }
  xml += '</dict></plist>';
  process.stdout.write(xml);
  process.exit(0);
}
if (cmd === 'write' && type === '-data') {
  db[domain] = db[domain] || {};
  db[domain][key] = Buffer.from(String(val), 'hex').toString('utf8');
  fs.writeFileSync(file, JSON.stringify(db));
  process.exit(0);
}
if (cmd === 'delete') {
  if (db[domain]) delete db[domain][key];
  fs.writeFileSync(file, JSON.stringify(db));
  process.exit(0);
}
process.exit(1);
`

test('applyAgentConfig popagent:在偏好域 providerSettings.document 维护 IHUI 实例,保留他方实例与字段,幂等', () => {
  withTmp((home) => {
    const fake = join(home, 'fake-defaults.cjs')
    writeFileSync(fake, FAKE_DEFAULTS_SOURCE, 'utf8')
    const stateFile = join(home, 'defaults-state.json')
    const initial = {
      version: 1,
      instances: [
        {
          sourceID: 'custom',
          id: 'other-id',
          displayName: 'Other',
          baseURL: 'https://other/v1',
          authKind: 'none',
          modelIDs: ['m1'],
        },
      ],
    }
    writeFileSync(
      stateFile,
      JSON.stringify({
        'ai.popagent.app': { 'providerSettings.document': JSON.stringify(initial) },
      }),
      'utf8',
    )
    const env = { POPAGENT_DEFAULTS_BIN: fake, FAKE_DEFAULTS_STATE: stateFile }
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-pop12345678',
      model: 'gpt-5.2',
      home,
      env,
    }
    const res = applyAgentConfig('popagent', { ...opts, fast: true })
    assert.equal(res.changed, true)
    assert.ok(res.notes.some((n) => n.includes('fast')))
    const db = JSON.parse(readFileSync(stateFile, 'utf8'))
    const doc = JSON.parse(db['ai.popagent.app']['providerSettings.document'])
    assert.equal(doc.instances.length, 2)
    assert.equal(doc.instances[0].displayName, 'Other', '他方实例保留')
    const ours = doc.instances.find((x) => x.displayName === 'IHUI')
    assert.equal(ours.baseURL, 'https://aizhs.top/v1')
    assert.equal(ours.authKind, 'apiKey')
    assert.deepEqual(ours.modelIDs, ['gpt-5.2'])
    assert.equal(ours.sourceID, 'custom')
    assert.equal(readAgentState('popagent', { home, env }).model, 'gpt-5.2')
    assert.equal(readAgentState('popagent', { home, env }).baseUrl, 'https://aizhs.top/v1')
    assert.equal(applyAgentConfig('popagent', opts).changed, false, '幂等')
    const res2 = applyAgentConfig('popagent', { ...opts, model: 'claude-opus-5-5' })
    assert.equal(res2.changed, true)
    const doc2 = JSON.parse(
      JSON.parse(readFileSync(stateFile, 'utf8'))['ai.popagent.app']['providerSettings.document'],
    )
    assert.equal(doc2.instances.filter((x) => x.displayName === 'IHUI').length, 1, '不重复添加实例')
    assert.deepEqual(doc2.instances.find((x) => x.displayName === 'IHUI').modelIDs, [
      'claude-opus-5-5',
    ])
  })
})

test('applyAgentConfig tinycast:在偏好域 aiConnections 维护 IHUI 连接,保留他方连接与 visionModels,幂等', () => {
  withTmp((home) => {
    const fake = join(home, 'fake-defaults.cjs')
    writeFileSync(fake, FAKE_DEFAULTS_SOURCE, 'utf8')
    const stateFile = join(home, 'defaults-state.json')
    const initial = [
      {
        id: 'other-id',
        name: 'Other',
        provider: 'openAICompatible',
        baseURL: 'https://other/v1',
        models: ['m1'],
        visionModels: [],
      },
    ]
    writeFileSync(
      stateFile,
      JSON.stringify({
        'com.abueammar.tinycast': {
          aiConnections: JSON.stringify(initial),
          aiDefaultModel: '{"api":{"connection":"other-id","model":"m1"}}',
        },
      }),
      'utf8',
    )
    const env = { TINYCAST_DEFAULTS_BIN: fake, FAKE_DEFAULTS_STATE: stateFile }
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-tiny1234567',
      model: 'gpt-5.2',
      home,
      env,
    }
    const res = applyAgentConfig('tinycast', { ...opts, fast: true })
    assert.equal(res.changed, true)
    const db = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(
      db['com.abueammar.tinycast'].aiDefaultModel,
      '{"api":{"connection":"other-id","model":"m1"}}',
      '不改默认选择键',
    )
    const list = JSON.parse(db['com.abueammar.tinycast'].aiConnections)
    assert.equal(list.length, 2)
    assert.equal(list[0].name, 'Other', '他方连接保留')
    const ours = list.find((x) => x.name === 'IHUI')
    assert.equal(ours.provider, 'openAICompatible')
    assert.equal(ours.baseURL, 'https://aizhs.top/v1')
    assert.deepEqual(ours.models, ['gpt-5.2'])
    assert.deepEqual(ours.visionModels, [])
    assert.equal(readAgentState('tinycast', { home, env }).model, 'gpt-5.2')
    assert.equal(applyAgentConfig('tinycast', opts).changed, false, '幂等')
    const res2 = applyAgentConfig('tinycast', { ...opts, model: 'claude-opus-5-5' })
    assert.equal(res2.changed, true)
    const list2 = JSON.parse(
      JSON.parse(readFileSync(stateFile, 'utf8'))['com.abueammar.tinycast'].aiConnections,
    )
    assert.equal(list2.filter((x) => x.name === 'IHUI').length, 1, '不重复添加连接')
    assert.deepEqual(list2.find((x) => x.name === 'IHUI').models, ['claude-opus-5-5'])
  })
})

test('unapplyAgentConfig:还原首次接入前的原文件(多次 apply 后仍回到最初快照)', () => {
  withTmp((home) => {
    const dir = join(home, '.claude')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'settings.json')
    const original = '{\n  "theme": "dark",\n  "env": {\n    "FOO": "bar"\n  }\n}\n'
    writeFileSync(file, original, 'utf8')
    const opts = {
      gatewayBaseUrl: 'https://aizhs.top',
      apiKey: 'sk-unapply-1234567',
      model: 'group/daily',
      home,
    }
    assert.equal(applyAgentConfig('claude-code', opts).changed, true)
    assert.equal(
      applyAgentConfig('claude-code', { ...opts, model: 'group/fast', fast: true }).changed,
      true,
    )
    assert.notEqual(readFileSync(file, 'utf8'), original)
    assert.deepEqual(
      listAppliedAgents({ home }).map((x) => x.agent),
      ['claude-code'],
    )
    const dry = unapplyAgentConfig('claude-code', { home, dryRun: true })
    assert.equal(dry.changed, true)
    assert.notEqual(readFileSync(file, 'utf8'), original, 'dry-run 不写盘')
    const res = unapplyAgentConfig('claude-code', { home })
    assert.equal(res.changed, true)
    assert.equal(readFileSync(file, 'utf8'), original, '恢复首次接入前原文')
    assert.equal(listAppliedAgents({ home }).length, 0)
    const again = unapplyAgentConfig('claude-code', { home })
    assert.equal(again.changed, false)
    assert.match(again.notes.join('\n'), /没有可撤销/)
  })
})

test('unapplyAgentConfig:接入时新建的配置文件撤销后删除;dry-run apply 不留快照', () => {
  withTmp((home) => {
    const file = join(home, '.gemini', '.env')
    const dry = applyAgentConfig('gemini-cli', {
      gatewayBaseUrl: 'https://aizhs.top',
      model: 'gemini-2.5-pro',
      home,
      dryRun: true,
    })
    assert.equal(dry.changed, true)
    assert.equal(existsSync(file), false)
    assert.equal(listAppliedAgents({ home }).length, 0, 'dry-run 不记快照')
    assert.equal(
      applyAgentConfig('gemini-cli', {
        gatewayBaseUrl: 'https://aizhs.top',
        model: 'gemini-2.5-pro',
        home,
      }).changed,
      true,
    )
    assert.equal(existsSync(file), true)
    const res = unapplyAgentConfig('gemini-cli', { home })
    assert.equal(res.changed, true)
    assert.equal(res.removed.length, 1)
    assert.equal(existsSync(file), false, '新建文件撤销后删除')
    assert.equal(listAppliedAgents({ home }).length, 0)
  })
})

test('CLI unapply 与 TUI 菜单 11:撤销接入并恢复原文件', () => {
  withTmp((home) => {
    const dir = join(home, '.claude')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'settings.json')
    const original = '{"theme":"light"}\n'
    writeFileSync(file, original, 'utf8')
    const applied = runCli(home, [
      'apply',
      'claude-code',
      '--base',
      'https://aizhs.top',
      '--key',
      'sk-cli-1234567',
      '--model',
      'group/daily',
    ])
    assert.equal(applied.status, 0, applied.stderr)
    const dry = runCli(home, ['unapply', 'claude-code', '--dry-run', '--json'])
    assert.equal(dry.status, 0, dry.stderr)
    assert.equal(JSON.parse(dry.stdout).results[0].changed, true)
    assert.notEqual(readFileSync(file, 'utf8'), original)
    const TUI = join(ROOT, 'scripts', 'relay-agent-tui.mjs')
    const tui = spawnSync(process.execPath, [TUI], {
      encoding: 'utf8',
      input: '11\nclaude-code\n0\n',
      env: {
        ...process.env,
        IHUI_AGENT_CONFIG_HOME: home,
        IHUI_RELAY_PROFILES_PATH: join(home, '.ihui-relay', 'profiles.json'),
      },
      timeout: 20000,
    })
    assert.equal(tui.status, 0, tui.stderr)
    assert.match(tui.stdout, /撤销 Agent 的网关接入/)
    assert.match(tui.stdout, /已撤销/)
    assert.equal(readFileSync(file, 'utf8'), original)
    const none = runCli(home, ['unapply', 'all'])
    assert.equal(none.status, 0, none.stderr)
    assert.match(none.stdout, /没有可撤销的 Agent 接入记录/)
  })
})
