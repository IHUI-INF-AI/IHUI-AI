// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Library 子代理 / MCP hub / 自动更新设置 / Library 专用 Key / 市场与分享 单测。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  applyLibrary,
  createLibrarySkill,
  libraryStatus,
  renderLibrarySubagent,
  unapplyLibrary,
  upsertLibraryMcpServer,
  upsertLibrarySubagent,
  updateLibrarySkillFromRemote,
  loadLibrary,
} from '../lib/relay-agent-config/library.mjs'
import {
  authenticateLibraryKey,
  createLibraryKey,
  deleteLibraryKey,
  listLibraryKeys,
} from '../lib/relay-agent-config/library-keys.mjs'
import {
  addSharedItem,
  deleteSharedItem,
  installMarketItem,
  likeSharedItem,
  listMarketItems,
  listSharedItems,
} from '../lib/relay-agent-config/library-market.mjs'

function tempHome() {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-library-new-'))
  return { dir, opts: { home: dir, env: {} } }
}

test('子代理：五家原生格式渲染、受管写盘、用户改过的文件不覆盖也不删除', () => {
  const { dir, opts } = tempHome()
  try {
    createLibrarySkill({ name: 'helper', content: '# helper' }, opts)
    upsertLibraryMcpServer({ name: 'docs', transport: 'http', url: 'https://x/mcp' }, opts)
    upsertLibrarySubagent(
      {
        name: 'reviewer',
        description: '代码审查员',
        prompt: '只报告有证据的问题。',
        model: 'claude-sonnet-4-5',
        effort: 'high',
        skills: ['helper', 'missing-skill'],
        mcp: ['docs', 'missing-mcp'],
        agents: [],
      },
      opts,
    )
    const doc = loadLibrary(opts)
    const claude = renderLibrarySubagent('claude-code', doc.subagents[0], doc)
    assert.match(claude, /^---\nname: "reviewer"\ndescription: "代码审查员"/)
    assert.match(claude, /model: "claude-sonnet-4-5"/)
    assert.match(claude, /skills: \["helper"\]/)
    assert.match(claude, /mcpServers: \["docs"\]/)
    assert.match(claude, /effort: high/)
    const codex = renderLibrarySubagent('codex', doc.subagents[0], doc)
    assert.match(codex, /^name = "reviewer"/)
    assert.match(codex, /model_reasoning_effort = "high"/)
    assert.doesNotMatch(codex, /model = "claude-sonnet/)
    assert.doesNotMatch(codex, /claude-sonnet/)
    assert.match(codex, /developer_instructions = /)
    const opencode = renderLibrarySubagent('opencode', doc.subagents[0], doc)
    assert.match(opencode, /mode: subagent/)
    assert.doesNotMatch(opencode, /^name:/m)
    const gemini = renderLibrarySubagent('gemini-cli', doc.subagents[0], doc)
    assert.match(gemini, /^---\nname: "reviewer"\ndescription: "代码审查员"\n---/)
    const qwen = renderLibrarySubagent('qwen-code', doc.subagents[0], doc)
    assert.match(qwen, /只报告有证据的问题。/)

    const res = applyLibrary({}, opts)
    assert.equal(res.changed > 0, true)
    const files = {
      claude: '.claude/agents/reviewer.md',
      codex: '.codex/agents/reviewer.toml',
      gemini: '.gemini/agents/reviewer.md',
      opencode: '.config/opencode/agents/reviewer.md',
      qwen: '.qwen/agents/reviewer.md',
    }
    for (const rel of Object.values(files)) assert.equal(existsSync(join(dir, rel)), true, rel)
    assert.match(readFileSync(join(dir, files.codex), 'utf8'), /name = "reviewer"/)

    const second = applyLibrary({}, opts)
    assert.equal(second.changed, 0)

    // 用户手改 Claude 的子代理文件：再次应用不覆盖，撤销也不删除
    const claudeFile = join(dir, files.claude)
    writeFileSync(claudeFile, '用户自己改的内容\n')
    upsertLibrarySubagent(
      {
        name: 'reviewer',
        description: '改过描述',
        prompt: '新的提示词',
        agents: [],
      },
      opts,
    )
    const third = applyLibrary({}, opts)
    assert.match(readFileSync(claudeFile, 'utf8'), /用户自己改的内容/)
    const entry = third.agents
      .find((a) => a.agent === 'claude-code')
      .subagents.entries.find((e) => e.name === 'reviewer')
    assert.equal(entry.action, 'skipped-modified')

    const un = unapplyLibrary({}, opts)
    assert.equal(un.changed > 0, true)
    assert.equal(existsSync(claudeFile), true, '用户改过的文件撤销后仍保留')
    assert.equal(existsSync(join(dir, files.codex)), false)
    assert.equal(existsSync(join(dir, files.gemini)), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('子代理校验：保留名、非法名称、缺少描述/提示词、effort 枚举', () => {
  const { dir, opts } = tempHome()
  try {
    assert.throws(
      () => upsertLibrarySubagent({ name: 'main', description: 'x', prompt: 'y' }, opts),
      /保留名/,
    )
    assert.throws(
      () => upsertLibrarySubagent({ name: 'Bad_Name', description: 'x', prompt: 'y' }, opts),
      /名称不合法/,
    )
    assert.throws(
      () => upsertLibrarySubagent({ name: 'ok-name', description: '', prompt: 'y' }, opts),
      /缺少描述/,
    )
    assert.throws(
      () => upsertLibrarySubagent({ name: 'ok-name', description: 'x', prompt: '  ' }, opts),
      /缺少提示词/,
    )
    assert.throws(
      () =>
        upsertLibrarySubagent(
          { name: 'ok-name', description: 'x', prompt: 'y', effort: 'turbo' },
          opts,
        ),
      /effort/,
    )
    upsertLibrarySubagent({ name: 'ok-name', description: 'x', prompt: 'y' }, opts)
    assert.equal(libraryStatus(opts).subagents.length, 1)
    assert.equal(libraryStatus(opts).autoUpdateSkills, false)
    assert.equal(libraryStatus(opts).mcpHub, false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('MCP hub 开启后 apply 写入单个 magpie 条目，关闭后恢复逐服务器条目', async () => {
  const { dir, opts } = tempHome()
  try {
    upsertLibraryMcpServer(
      { name: 'docs', transport: 'http', url: 'https://docs.example/mcp' },
      opts,
    )
    const { setLibraryMcpHub } = await import('../lib/relay-agent-config/library.mjs')
    setLibraryMcpHub(true, opts)
    const res = applyLibrary({}, opts)
    const claudeJson = JSON.parse(readFileSync(join(dir, '.claude.json'), 'utf8'))
    assert.equal(
      claudeJson.mcpServers.magpie.url,
      'http://127.0.0.1:8802/mcp/magpie/hub/claude-code',
    )
    assert.equal(claudeJson.mcpServers.docs, undefined)
    assert.match(res.agents[0].notes.join('\n'), /MCP hub 已开启/)

    setLibraryMcpHub(false, opts)
    const res2 = applyLibrary({}, opts)
    const claudeJson2 = JSON.parse(readFileSync(join(dir, '.claude.json'), 'utf8'))
    assert.equal(claudeJson2.mcpServers.magpie, undefined)
    assert.equal(claudeJson2.mcpServers.docs.url, 'https://docs.example/mcp')
    assert.equal(res2.changed > 0, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('手工创建技能不能从远端刷新；Library Key 只返回一次并可验证/删除', () => {
  const { dir, opts } = tempHome()
  try {
    createLibrarySkill({ name: 'manual-skill', content: '# manual' }, opts)
    assert.throws(() => updateLibrarySkillFromRemote('manual-skill', opts), /没有可更新/)
    const created = createLibraryKey({ label: 'CI', scope: 'any' }, opts)
    assert.match(created.key, /^ihui_lib_[a-f0-9]{8}_[a-f0-9]{48}$/)
    assert.equal(created.record.scope, 'any')
    assert.equal('secret' in created.record, false)
    assert.equal(listLibraryKeys(opts).length, 1)
    const ok = authenticateLibraryKey(created.key, opts)
    assert.equal(ok.valid, true)
    assert.equal(ok.scope, 'any')
    assert.equal(authenticateLibraryKey(`${created.key.slice(0, -1)}0`, opts).valid, false)
    assert.deepEqual(deleteLibraryKey(created.record.id, opts), { removed: true })
    assert.equal(authenticateLibraryKey(created.key, opts).valid, false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('市场与本地分享：排序、搜索、安装到 Library、分享登记/点赞/删除', () => {
  const { dir, opts } = tempHome()
  try {
    const rules = listMarketItems({ kind: 'instructions', sort: 'liked' })
    assert.equal(rules.length > 0, true)
    assert.equal(rules[0].likes >= rules[rules.length - 1].likes, true)
    assert.equal(
      listMarketItems({ q: '代码审查' }).some((x) => x.id === 'subagent-reviewer'),
      true,
    )

    const installed = installMarketItem('rule-chinese-concise', opts)
    assert.equal(installed.installed, true)
    assert.equal(loadLibrary(opts).instructions.sets.length, 1)
    installMarketItem('subagent-explorer', opts)
    assert.equal(loadLibrary(opts).subagents[0].name, 'explorer')

    const shared = addSharedItem(
      {
        kind: 'skills',
        name: '共享技能',
        description: '本地分享测试',
        payload: { name: 'shared-skill', content: '# shared' },
      },
      opts,
    )
    assert.equal(listSharedItems({ kind: 'skills' }, opts).length, 1)
    const liked = likeSharedItem(shared.id, opts)
    assert.equal(liked.likes, 1)
    installMarketItem(shared.id, opts)
    assert.equal(
      loadLibrary(opts).skills.some((s) => s.name === 'shared-skill'),
      true,
    )
    assert.deepEqual(deleteSharedItem(shared.id, opts), { removed: true })
    assert.equal(listSharedItems({}, opts).length, 0)

    const mcpShare = addSharedItem(
      {
        kind: 'mcp',
        name: '带密钥的 MCP',
        payload: { name: 'secret-mcp', command: 'node', env: { TOKEN: 'x' }, headers: { A: 'b' } },
      },
      opts,
    )
    assert.equal('env' in mcpShare.payload, false)
    assert.equal('headers' in mcpShare.payload, false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
