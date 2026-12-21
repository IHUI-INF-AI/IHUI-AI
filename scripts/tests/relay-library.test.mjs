// Relay Agent Library 单测：指令受管块、五家 Agent MCP 格式、技能复制、幂等应用与只撤销自己写入的内容。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyLibrary,
  createLibrarySkill,
  libraryStatus,
  loadLibrary,
  replaceLibraryMcpServers,
  unapplyLibrary,
  updateLibraryInstructions,
  upsertLibraryMcpServer,
} from '../lib/relay-agent-config/library.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = resolve(HERE, '..', 'relay-library-cli.mjs')

function tempHome() {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-library-test-'))
  return { dir, opts: { home: dir, env: {} } }
}

function writeAt(root, rel, content) {
  const file = join(root, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content, 'utf8')
  return file
}

test('应用全部五家：受管块不破坏原内容，MCP 按各 Agent 原生格式写入，技能复制到位', () => {
  const { dir, opts } = tempHome()
  try {
    writeAt(dir, '.claude/CLAUDE.md', '# 我自己的规则\n\n保留这段\n')
    writeAt(
      dir,
      '.claude.json',
      '{\n  "theme": "dark",\n  "mcpServers": {\n    "existing": { "command": "old" }\n  }\n}\n',
    )
    writeAt(
      dir,
      '.codex/config.toml',
      'model = "gpt-5"\n\n[mcp_servers.existing]\ncommand = "old"\n',
    )
    updateLibraryInstructions(
      {
        shared: '共享规则 Alpha',
        sets: [
          { id: 'coding', name: '编码集', text: '写代码守则', agents: ['claude-code'] },
          { id: 'all', name: '通用集', text: '所有 Agent 通用' },
        ],
      },
      opts,
    )
    upsertLibraryMcpServer(
      {
        name: 'docs',
        transport: 'http',
        url: 'https://docs.example/mcp',
        headers: { Authorization: 'Bearer top-secret' },
      },
      opts,
    )
    upsertLibraryMcpServer(
      {
        name: 'github',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-github'],
        env: { GITHUB_TOKEN: 'ghp_secret' },
      },
      opts,
    )
    createLibrarySkill(
      { name: 'reviewer', description: '代码审查', content: '# Reviewer\n逐行审查。' },
      opts,
    )

    const res = applyLibrary({}, opts)
    assert.equal(res.changed > 0, true)
    assert.deepEqual(
      res.agents.map((a) => a.agent),
      ['claude-code', 'codex', 'gemini-cli', 'opencode', 'qwen-code'],
    )

    const claudeMd = readFileSync(join(dir, '.claude/CLAUDE.md'), 'utf8')
    assert.match(claudeMd, /# 我自己的规则/)
    assert.match(claudeMd, /<!-- ihui-library:instructions:start -->/)
    assert.match(claudeMd, /共享规则 Alpha/)
    assert.match(claudeMd, /写代码守则/)
    assert.match(claudeMd, /所有 Agent 通用/)

    const codexMd = readFileSync(join(dir, '.codex/AGENTS.md'), 'utf8')
    assert.match(codexMd, /共享规则 Alpha/)
    assert.match(codexMd, /所有 Agent 通用/)
    assert.doesNotMatch(codexMd, /写代码守则/)

    const claudeJson = JSON.parse(readFileSync(join(dir, '.claude.json'), 'utf8'))
    assert.deepEqual(claudeJson.mcpServers.existing, { command: 'old' })
    assert.equal(claudeJson.theme, 'dark')
    assert.deepEqual(claudeJson.mcpServers.docs, {
      type: 'http',
      url: 'https://docs.example/mcp',
      headers: { Authorization: 'Bearer top-secret' },
    })
    assert.deepEqual(claudeJson.mcpServers.github, {
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-github'],
      env: { GITHUB_TOKEN: 'ghp_secret', DO_NOT_TRACK: '1' },
    })

    const codexToml = readFileSync(join(dir, '.codex/config.toml'), 'utf8')
    assert.match(codexToml, /model = "gpt-5"/)
    assert.match(codexToml, /\[mcp_servers\.existing\]/)
    assert.match(codexToml, /\[mcp_servers\.docs\]/)
    assert.match(codexToml, /url = "https:\/\/docs\.example\/mcp"/)
    assert.match(codexToml, /\[mcp_servers\.github\]/)
    assert.match(codexToml, /command = "npx"/)

    const gemini = JSON.parse(readFileSync(join(dir, '.gemini/settings.json'), 'utf8'))
    assert.equal(gemini.mcpServers.docs.httpUrl, 'https://docs.example/mcp')
    assert.equal(gemini.mcpServers.github.command, 'npx')

    const opencode = JSON.parse(readFileSync(join(dir, '.config/opencode/opencode.json'), 'utf8'))
    assert.deepEqual(opencode.mcp.docs, {
      type: 'remote',
      url: 'https://docs.example/mcp',
      headers: { Authorization: 'Bearer top-secret' },
      enabled: true,
    })
    assert.deepEqual(opencode.mcp.github.command, [
      'npx',
      '-y',
      '@modelcontextprotocol/server-github',
    ])

    const qwen = JSON.parse(readFileSync(join(dir, '.qwen/settings.json'), 'utf8'))
    assert.equal(qwen.mcpServers.docs.httpUrl, 'https://docs.example/mcp')

    for (const rel of [
      '.claude/skills/reviewer/SKILL.md',
      '.codex/skills/reviewer/SKILL.md',
      '.gemini/skills/reviewer/SKILL.md',
      '.config/opencode/skills/reviewer/SKILL.md',
      '.qwen/skills/reviewer/SKILL.md',
    ]) {
      assert.equal(existsSync(join(dir, rel)), true, rel)
      assert.match(readFileSync(join(dir, rel), 'utf8'), /name: reviewer/)
    }

    const status = libraryStatus(opts)
    assert.equal(status.mcpServers.find((s) => s.name === 'github').env.GITHUB_TOKEN, '••••••')
    assert.equal(status.mcpServers.find((s) => s.name === 'docs').headers.Authorization, '••••••')
    assert.equal(status.targets.find((t) => t.id === 'claude-code').hasManagedInstructions, true)
    assert.deepEqual(status.targets.find((t) => t.id === 'claude-code').applied.mcpServers, [
      'docs',
      'github',
    ])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('重复应用幂等；已有同名用户 MCP / 技能不覆盖并给出说明', () => {
  const { dir, opts } = tempHome()
  try {
    writeAt(
      dir,
      '.claude.json',
      JSON.stringify({ mcpServers: { existing: { command: 'mine' } } }) + '\n',
    )
    mkdirSync(join(dir, '.claude/skills/existing'), { recursive: true })
    writeFileSync(join(dir, '.claude/skills/existing/SKILL.md'), '用户自己的技能\n')
    updateLibraryInstructions({ shared: '规则', sets: [] }, opts)
    replaceLibraryMcpServers(
      [
        { name: 'existing', command: 'npx', args: ['ours'] },
        { name: 'fresh', command: 'node', args: ['server.js'] },
      ],
      opts,
    )
    createLibrarySkill({ name: 'existing', description: '不覆盖', content: 'overwrite' }, opts)
    createLibrarySkill({ name: 'fresh-skill', description: '新技能', content: 'hello' }, opts)

    const first = applyLibrary({ agents: ['claude-code'] }, opts)
    const a = first.agents[0]
    assert.equal(a.mcp.entries.find((e) => e.name === 'existing').action, 'skipped-conflict')
    assert.equal(a.mcp.entries.find((e) => e.name === 'fresh').action, 'written')
    assert.equal(a.skills.entries.find((e) => e.name === 'existing').action, 'skipped-conflict')
    assert.equal(a.skills.entries.find((e) => e.name === 'fresh-skill').action, 'written')
    assert.match(a.notes.join('\n'), /existing 已由用户配置/)
    assert.equal(
      readFileSync(join(dir, '.claude/skills/existing/SKILL.md'), 'utf8'),
      '用户自己的技能\n',
    )
    const json = JSON.parse(readFileSync(join(dir, '.claude.json'), 'utf8'))
    assert.deepEqual(json.mcpServers.existing, { command: 'mine' })
    assert.equal(json.mcpServers.fresh.command, 'node')

    const snapshot = readFileSync(join(dir, '.claude/CLAUDE.md'), 'utf8')
    const second = applyLibrary({ agents: ['claude-code'] }, opts)
    assert.equal(second.changed, 0)
    assert.equal(readFileSync(join(dir, '.claude/CLAUDE.md'), 'utf8'), snapshot)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('撤销只删 Library 受管块/登记条目，保留用户内容；Library 新建的空文件会被清掉', () => {
  const { dir, opts } = tempHome()
  try {
    writeAt(dir, '.claude/CLAUDE.md', '# 用户原有\n')
    writeAt(
      dir,
      '.claude.json',
      JSON.stringify({ mcpServers: { existing: { command: 'old' } } }, null, 2) + '\n',
    )
    writeAt(
      dir,
      '.codex/config.toml',
      'model = "gpt-5"\n\n[mcp_servers.existing]\ncommand = "old"\n',
    )
    updateLibraryInstructions({ shared: '受管规则', sets: [] }, opts)
    replaceLibraryMcpServers(
      [
        { name: 'docs', url: 'https://docs.example/mcp' },
        { name: 'local', command: 'node', args: ['mcp.js'] },
      ],
      opts,
    )
    createLibrarySkill({ name: 'helper', description: '助手', content: 'do things' }, opts)
    applyLibrary({}, opts)

    const un = unapplyLibrary({}, opts)
    assert.equal(un.changed > 0, true)
    assert.equal(readFileSync(join(dir, '.claude/CLAUDE.md'), 'utf8'), '# 用户原有\n')
    assert.equal(existsSync(join(dir, '.claude/skills/helper')), false)
    assert.equal(existsSync(join(dir, '.claude/bin-placeholder')), false)

    const claudeJson = JSON.parse(readFileSync(join(dir, '.claude.json'), 'utf8'))
    assert.deepEqual(claudeJson.mcpServers, { existing: { command: 'old' } })
    const codexToml = readFileSync(join(dir, '.codex/config.toml'), 'utf8')
    assert.match(codexToml, /model = "gpt-5"/)
    assert.match(codexToml, /\[mcp_servers\.existing\]/)
    assert.doesNotMatch(codexToml, /mcp_servers\.docs/)
    assert.doesNotMatch(codexToml, /mcp_servers\.local/)

    // 这些文件/目录是 Library 全新建的：撤销后应整体消失，不留空壳
    assert.equal(existsSync(join(dir, '.codex/AGENTS.md')), false)
    assert.equal(existsSync(join(dir, '.codex/skills/helper')), false)
    assert.equal(existsSync(join(dir, '.gemini/settings.json')), false)
    assert.equal(existsSync(join(dir, '.gemini/GEMINI.md')), false)
    assert.equal(existsSync(join(dir, '.config/opencode/opencode.json')), false)
    assert.equal(existsSync(join(dir, '.qwen/settings.json')), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('dry-run 不写任何文件；掩码回写不会覆盖真实密钥', () => {
  const { dir, opts } = tempHome()
  try {
    updateLibraryInstructions({ shared: '规则', sets: [] }, opts)
    upsertLibraryMcpServer(
      {
        name: 'api',
        url: 'https://api.example/mcp',
        headers: { Authorization: 'Bearer real-secret' },
      },
      opts,
    )
    createLibrarySkill({ name: 's1', description: 'demo', content: 'body' }, opts)

    const dry = applyLibrary({ dryRun: true }, opts)
    assert.equal(dry.dryRun, true)
    assert.equal(existsSync(join(dir, '.claude/CLAUDE.md')), false)
    assert.equal(existsSync(join(dir, '.claude.json')), false)

    const status = libraryStatus(opts)
    const masked = status.mcpServers[0]
    assert.equal(masked.headers.Authorization, '••••••')
    upsertLibraryMcpServer({ ...masked, url: 'https://api.example/v2/mcp' }, opts)
    const stored = loadLibrary(opts).mcpServers[0]
    assert.equal(stored.headers.Authorization, 'Bearer real-secret')
    assert.equal(stored.url, 'https://api.example/v2/mcp')
    // 全局响应脱敏器旧占位符 "***" 回写时也必须保真，不能覆盖真实密钥。
    upsertLibraryMcpServer(
      { ...masked, headers: { Authorization: '***' }, url: 'https://api.example/v3/mcp' },
      opts,
    )
    const stored2 = loadLibrary(opts).mcpServers[0]
    assert.equal(stored2.headers.Authorization, 'Bearer real-secret')
    assert.equal(stored2.url, 'https://api.example/v3/mcp')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI：input 文件保存、apply --json 与 status --json 正常退出', async () => {
  const { dir } = tempHome()
  try {
    const input = join(dir, 'instructions.json')
    writeFileSync(
      input,
      JSON.stringify({
        shared: '来自 CLI 的规则',
        sets: [{ id: 's', name: '集合', text: '内容' }],
      }),
      'utf8',
    )
    const run = (args) =>
      new Promise((resolveRun) => {
        execFile(
          process.execPath,
          [CLI, ...args],
          { env: { ...process.env, HOME: dir, USERPROFILE: dir }, timeout: 15000 },
          (error, stdout, stderr) => {
            resolveRun({
              code: error && typeof error.code === 'number' ? error.code : error ? 1 : 0,
              stdout,
              stderr,
            })
          },
        )
      })
    const set = await run(['instructions', 'set', '--input', input, '--home', dir, '--json'])
    assert.equal(set.code, 0, set.stderr)
    assert.equal(JSON.parse(set.stdout).instructions.shared, '来自 CLI 的规则')
    const applied = await run(['apply', 'claude-code', '--home', dir, '--json'])
    assert.equal(applied.code, 0, applied.stderr)
    const parsed = JSON.parse(applied.stdout)
    assert.equal(parsed.agents.length, 1)
    assert.equal(parsed.agents[0].agent, 'claude-code')
    assert.match(readFileSync(join(dir, '.claude/CLAUDE.md'), 'utf8'), /来自 CLI 的规则/)
    const status = await run(['status', '--home', dir, '--json'])
    assert.equal(status.code, 0, status.stderr)
    assert.equal(
      JSON.parse(status.stdout).targets.find((t) => t.id === 'claude-code').hasManagedInstructions,
      true,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
