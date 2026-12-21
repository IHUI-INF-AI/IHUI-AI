// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  collectLocalSessionUsage,
  defaultLocalSessionRoots,
  parseLocalSessionText,
  parseOpenCodeLegacyDir,
  parseOpenCodeSqlite,
} from '../src/services/relay-magpie-local-sessions.js'
import { loadExtraUsageRows } from '../src/services/relay-magpie-usage-extras.js'

const dirs: string[] = []
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-local-sessions-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {}
  }
})

const CLAUDE_LINES = [
  JSON.stringify({
    type: 'user',
    sessionId: 'claude-sess',
    message: { role: 'user', content: 'hello' },
  }),
  JSON.stringify({
    type: 'assistant',
    sessionId: 'claude-sess',
    timestamp: '2026-12-22T01:00:00.000Z',
    message: {
      id: 'msg_1',
      role: 'assistant',
      model: 'claude-sonnet-4-6',
      usage: {
        input_tokens: 100,
        output_tokens: 20,
        cache_read_input_tokens: 30,
        cache_creation_input_tokens: 10,
      },
    },
  }),
  JSON.stringify({
    type: 'assistant',
    sessionId: 'claude-sess',
    timestamp: '2026-12-22T01:00:01.000Z',
    message: {
      id: 'msg_1',
      role: 'assistant',
      model: 'claude-sonnet-4-6',
      usage: { input_tokens: 100, output_tokens: 20 },
    },
  }),
  JSON.stringify({
    type: 'assistant',
    sessionId: 'claude-sess',
    timestamp: '2026-12-22T01:01:00.000Z',
    message: {
      id: 'msg_2',
      role: 'assistant',
      model: 'claude-haiku-4-5',
      usage: { input_tokens: 5, output_tokens: 2 },
    },
  }),
  JSON.stringify({
    type: 'assistant',
    sessionId: 'claude-sess',
    timestamp: '2026-12-22T01:02:00.000Z',
    message: {
      id: 'msg_3',
      role: 'assistant',
      model: '<synthetic>',
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  }),
  '{broken-json',
].join('\n')

const CODEX_LINES = [
  JSON.stringify({
    timestamp: '2026-12-22T01:00:00.000Z',
    type: 'session_meta',
    payload: { id: 'codex-sess', model_provider: 'openai' },
  }),
  JSON.stringify({
    timestamp: '2026-12-22T01:00:00.000Z',
    type: 'turn_context',
    payload: { model: 'gpt-5-codex' },
  }),
  JSON.stringify({
    timestamp: '2026-12-22T01:00:10.000Z',
    type: 'event_msg',
    payload: {
      type: 'token_count',
      info: {
        total_token_usage: {
          input_tokens: 100,
          cached_input_tokens: 40,
          output_tokens: 10,
          reasoning_output_tokens: 2,
        },
      },
    },
  }),
  JSON.stringify({
    timestamp: '2026-12-22T01:01:10.000Z',
    type: 'event_msg',
    payload: {
      type: 'token_count',
      info: {
        total_token_usage: {
          input_tokens: 150,
          cached_input_tokens: 50,
          output_tokens: 20,
          reasoning_output_tokens: 3,
        },
      },
    },
  }),
  JSON.stringify({
    timestamp: '2026-12-22T01:02:10.000Z',
    type: 'event_msg',
    payload: {
      type: 'token_usage_record',
      id: 'rec-1',
      model: 'gpt-5',
      input_tokens: 7,
      output_tokens: 3,
      cached_input_tokens: 1,
    },
  }),
].join('\n')

const PI_LINES = [
  JSON.stringify({ type: 'session', id: 'pi-sess', model: 'claude-sonnet-4-6' }),
  JSON.stringify({
    type: 'message',
    id: 'm1',
    timestamp: '2026-12-22T02:00:00.000Z',
    message: {
      role: 'assistant',
      provider: 'anthropic',
      model: 'claude-sonnet-4-6',
      usage: { input: 12, output: 34, cacheRead: 5, cacheWrite: 3 },
    },
  }),
  JSON.stringify({
    type: 'message',
    id: 'm1',
    timestamp: '2026-12-22T02:00:01.000Z',
    message: { role: 'assistant', usage: { input: 12, output: 34 } },
  }),
].join('\n')

const OMP_LINES = [
  JSON.stringify({
    type: 'model_usage',
    id: 'omp1',
    timestamp: '2026-12-22T02:05:00.000Z',
    model: 'gpt-5.1',
    provider: 'openai',
    usage: { input: 20, output: 10, reasoning: 4 },
  }),
].join('\n')

const GEMINI_JSON = JSON.stringify({
  sessionId: 'gem-sess',
  startTime: '2026-12-22T03:00:00.000Z',
  lastUpdated: '2026-12-22T03:00:05.000Z',
  messages: [
    { id: 'u1', type: 'user', content: 'hello' },
    {
      id: 'g1',
      type: 'gemini',
      timestamp: '2026-12-22T03:00:05.000Z',
      model: 'gemini-2.5-pro',
      tokens: { input: 20, output: 5, cached: 2, thoughts: 1 },
    },
    {
      id: 'g2',
      type: 'gemini',
      timestamp: '2026-12-22T03:00:09.000Z',
      tokens: { input: 4, output: 1 },
    },
  ],
})

interface TestSqliteStatement {
  run(...args: unknown[]): void
}
interface TestSqliteDb {
  exec(sql: string): void
  prepare(sql: string): TestSqliteStatement
  close(): void
}
function openTestSqliteDb(dbPath: string): TestSqliteDb {
  const require = createRequire(import.meta.url)
  const mod = require('node:sqlite') as {
    DatabaseSync: new (p: string, opts?: { readOnly?: boolean }) => TestSqliteDb
  }
  return new mod.DatabaseSync(dbPath)
}

describe('Magpie 本地 Agent 会话用量读取（第 201 批）', () => {
  it('Claude Code：读取 assistant usage、同消息去重、跳过 synthetic 与损坏行', () => {
    const parsed = parseLocalSessionText('claude-code', CLAUDE_LINES, 'claude-file')
    expect(parsed.skippedLines).toBe(1)
    expect(parsed.entries).toHaveLength(2)
    expect(parsed.entries[0]).toMatchObject({
      agent: 'claude-code',
      provider: 'anthropic',
      model: 'claude-sonnet-4-6',
      in: 100,
      out: 20,
      cache_read: 30,
      cache_write: 10,
      session: 'claude-sess',
      status: 200,
      t: '2026-12-22T01:00:00.000Z',
    })
    expect(parsed.entries[1]).toMatchObject({ model: 'claude-haiku-4-5', in: 5, out: 2 })
  })

  it('Codex：跟踪会话/模型，按累计差值计算用量并兼容 token_usage_record', () => {
    const parsed = parseLocalSessionText('codex', CODEX_LINES, 'codex-file')
    expect(parsed.skippedLines).toBe(0)
    expect(parsed.entries).toHaveLength(3)
    expect(parsed.entries[0]).toMatchObject({
      agent: 'codex',
      provider: 'openai',
      model: 'gpt-5-codex',
      in: 100,
      out: 10,
      cache_read: 40,
      reasoning: 2,
      session: 'codex-sess',
    })
    expect(parsed.entries[1]).toMatchObject({
      model: 'gpt-5-codex',
      in: 50,
      out: 10,
      cache_read: 10,
      reasoning: 1,
    })
    expect(parsed.entries[2]).toMatchObject({
      model: 'gpt-5',
      in: 7,
      out: 3,
      cache_read: 1,
    })
  })

  it('Pi 与 Oh My Pi：读取 message usage / model_usage 并按消息 id 去重', () => {
    const pi = parseLocalSessionText('pi', PI_LINES, 'pi-file')
    expect(pi.entries).toHaveLength(1)
    expect(pi.entries[0]).toMatchObject({
      agent: 'pi',
      provider: 'anthropic',
      model: 'claude-sonnet-4-6',
      in: 12,
      out: 34,
      cache_read: 5,
      cache_write: 3,
      session: 'pi-sess',
    })
    const omp = parseLocalSessionText('oh-my-pi', OMP_LINES, 'omp-file')
    expect(omp.entries).toHaveLength(1)
    expect(omp.entries[0]).toMatchObject({
      agent: 'oh-my-pi',
      provider: 'openai',
      model: 'gpt-5.1',
      in: 20,
      out: 10,
      reasoning: 4,
    })
  })

  it('Gemini CLI：读取 session JSON 消息 tokens 与缓存/思考计数', () => {
    const parsed = parseLocalSessionText('gemini-cli', GEMINI_JSON, 'gem-file')
    expect(parsed.entries).toHaveLength(2)
    expect(parsed.entries[0]).toMatchObject({
      agent: 'gemini-cli',
      provider: 'google',
      model: 'gemini-2.5-pro',
      in: 20,
      out: 5,
      cache_read: 2,
      reasoning: 1,
      session: 'gem-sess',
    })
    expect(parsed.entries[1]).toMatchObject({ model: 'gemini-2.5-pro', in: 4, out: 1 })
  })

  it('采集器：按根目录扫描、追加 direct-usage.jsonl、重复扫描去重，并可被用量账本读取', async () => {
    const dir = tempDir()
    const roots = {
      'claude-code': [join(dir, 'claude')],
      codex: [join(dir, 'codex')],
      pi: [join(dir, 'pi')],
      'oh-my-pi': [join(dir, 'omp')],
      'gemini-cli': [join(dir, 'gemini')],
    }
    mkdirSync(join(dir, 'claude', 'proj'), { recursive: true })
    mkdirSync(join(dir, 'codex', '2026'), { recursive: true })
    mkdirSync(join(dir, 'pi'), { recursive: true })
    mkdirSync(join(dir, 'omp'), { recursive: true })
    mkdirSync(join(dir, 'gemini', 'tmp1', 'chats'), { recursive: true })
    writeFileSync(join(dir, 'claude', 'proj', 'a.jsonl'), CLAUDE_LINES)
    writeFileSync(join(dir, 'codex', '2026', 'b.jsonl'), CODEX_LINES)
    writeFileSync(join(dir, 'pi', 'c.jsonl'), PI_LINES)
    writeFileSync(join(dir, 'omp', 'd.jsonl'), OMP_LINES)
    writeFileSync(join(dir, 'gemini', 'tmp1', 'chats', 'session-abc.json'), GEMINI_JSON)
    const directFile = join(dir, 'direct-usage.jsonl')
    const env = { RELAY_MAGPIE_DIRECT_USAGE_FILE: directFile } as NodeJS.ProcessEnv
    const first = collectLocalSessionUsage({
      env,
      roots,
      opencodeDbPaths: [],
      opencodeLegacyDirs: [],
      ownerUserId: 'u1',
      ownerKeyId: 'k1',
    })
    expect(first.scannedFiles).toBe(5)
    expect(first.parsed).toBe(9)
    expect(first.added).toBe(9)
    expect(first.skipped).toBe(0)
    expect(first.writtenTo).toBe(directFile)
    expect(first.byAgent).toEqual({
      'claude-code': 2,
      codex: 3,
      pi: 1,
      'oh-my-pi': 1,
      'gemini-cli': 2,
    })
    expect(readFileSync(directFile, 'utf8').trim().split('\n')).toHaveLength(9)
    const second = collectLocalSessionUsage({
      env,
      roots,
      opencodeDbPaths: [],
      opencodeLegacyDirs: [],
      ownerKeyId: 'k1',
      ownerUserId: 'u1',
    })
    expect(second.added).toBe(0)
    expect(second.skipped).toBe(9)
    expect(second.writtenTo).toBeNull()
    const rows = await loadExtraUsageRows({ id: 'k1', userId: 'u1' }, true, null, env)
    expect(rows).toHaveLength(9)
    expect(rows.every((r) => r.origin === 'session')).toBe(true)
    expect(rows.find((r) => r.model === 'gemini-2.5-pro')).toMatchObject({
      agent: 'gemini-cli',
      cache_read: 2,
      reasoning: 1,
      original_ids: { session_id: 'gem-sess' },
    })
  })

  it('采集器：读取预算不足时显式标记 limited 而不写半截文件；默认根目录可用环境变量覆盖', () => {
    const dir = tempDir()
    const root = join(dir, 'claude')
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'a.jsonl'), CLAUDE_LINES)
    const directFile = join(dir, 'direct-usage.jsonl')
    const env = {
      RELAY_MAGPIE_DIRECT_USAGE_FILE: directFile,
      MAGPIE_CLAUDE_SESSIONS_DIR: root,
    } as NodeJS.ProcessEnv
    expect(defaultLocalSessionRoots(env)['claude-code']).toEqual([root])
    const limited = collectLocalSessionUsage({
      env,
      roots: { 'claude-code': [root] },
      opencodeDbPaths: [],
      opencodeLegacyDirs: [],
      maxScanBytes: 1,
    })
    expect(limited.limited).toBe(true)
    expect(limited.scannedFiles).toBe(0)
    expect(limited.added).toBe(0)
    expect(limited.writtenTo).toBeNull()
  })

  it('OpenCode SQLite：只读读取 V1 message 与 V2 session_message，映射令牌/缓存/推理并跳过非 assistant 与坏行', () => {
    const dir = tempDir()
    const dbPath = join(dir, 'opencode.db')
    const db = openTestSqliteDb(dbPath)
    db.exec(
      'CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT)',
    )
    db.exec(
      'CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT)',
    )
    const t = Date.UTC(2026, 11, 22, 4, 0, 0)
    const ins = db.prepare(
      'INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?)',
    )
    ins.run(
      'msg_a',
      'oc-sess',
      t,
      t,
      JSON.stringify({
        id: 'msg_a',
        sessionID: 'oc-sess',
        role: 'assistant',
        time: { created: t, completed: t + 1000 },
        modelID: 'claude-sonnet-4-6',
        providerID: 'anthropic',
        tokens: { input: 120, output: 30, reasoning: 5, cache: { read: 40, write: 10 } },
      }),
    )
    ins.run(
      'msg_user',
      'oc-sess',
      t,
      t,
      JSON.stringify({
        id: 'msg_user',
        role: 'user',
        modelID: 'x',
        tokens: { input: 5, output: 1 },
      }),
    )
    ins.run(
      'msg_err',
      'oc-sess',
      t,
      t,
      JSON.stringify({
        id: 'msg_err',
        role: 'assistant',
        time: { created: t },
        modelID: 'claude-haiku-4-5',
        providerID: 'anthropic',
        error: { name: 'APIError' },
        tokens: { input: 2, output: 0 },
      }),
    )
    ins.run('msg_bad', 'oc-sess', t, t, '{not-json')
    const ins2 = db.prepare(
      'INSERT INTO session_message (id, session_id, time_created, data) VALUES (?, ?, ?, ?)',
    )
    ins2.run(
      'msg_v2',
      'oc-sess-2',
      t,
      JSON.stringify({
        id: 'msg_v2',
        type: 'assistant',
        model: 'gpt-5.1',
        provider: 'openai',
        time: { created: t + 5000 },
        tokens: { input: 8, output: 2, cacheRead: 3 },
      }),
    )
    db.close()
    const parsed = parseOpenCodeSqlite(dbPath)
    expect(parsed.error).toBeUndefined()
    expect(parsed.entries).toHaveLength(3)
    expect(parsed.entries.find((e) => e.model === 'claude-sonnet-4-6')).toMatchObject({
      agent: 'opencode',
      provider: 'anthropic',
      in: 120,
      out: 30,
      reasoning: 5,
      cache_read: 40,
      cache_write: 10,
      session: 'oc-sess',
      status: 200,
      t: new Date(t + 1000).toISOString(),
    })
    expect(parsed.entries.find((e) => e.model === 'claude-haiku-4-5')?.status).toBe(500)
    expect(parsed.entries.find((e) => e.model === 'gpt-5.1')).toMatchObject({
      provider: 'openai',
      in: 8,
      out: 2,
      cache_read: 3,
      session: 'oc-sess-2',
    })
  })

  it('OpenCode legacy JSON 与 SQLite 一并采集：追加 direct-usage.jsonl，重复扫描去重', () => {
    const dir = tempDir()
    const dbPath = join(dir, 'opencode.db')
    const db = openTestSqliteDb(dbPath)
    db.exec(
      'CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT)',
    )
    const t = Date.UTC(2026, 11, 22, 5, 0, 0)
    db.prepare(
      'INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?)',
    ).run(
      'db-msg',
      'oc-db-sess',
      t,
      t,
      JSON.stringify({
        id: 'db-msg',
        role: 'assistant',
        time: { created: t },
        modelID: 'claude-sonnet-4-6',
        providerID: 'anthropic',
        tokens: { input: 10, output: 4 },
      }),
    )
    db.close()
    const legacyDir = join(dir, 'legacy')
    mkdirSync(legacyDir, { recursive: true })
    writeFileSync(
      join(legacyDir, 'msg.json'),
      JSON.stringify({
        id: 'leg-1',
        role: 'assistant',
        time: { created: t + 1000 },
        modelID: 'legacy-model',
        providerID: 'anthropic',
        tokens: { input: 2, output: 1 },
      }),
    )
    const legacy = parseOpenCodeLegacyDir(legacyDir)
    expect(legacy.entries).toHaveLength(1)
    expect(legacy.entries[0]).toMatchObject({
      agent: 'opencode',
      model: 'legacy-model',
      in: 2,
      out: 1,
    })
    const directFile = join(dir, 'direct-usage.jsonl')
    const env = { RELAY_MAGPIE_DIRECT_USAGE_FILE: directFile } as NodeJS.ProcessEnv
    const first = collectLocalSessionUsage({
      env,
      roots: {
        'claude-code': [],
        codex: [],
        pi: [],
        'oh-my-pi': [],
        'gemini-cli': [],
      },
      opencodeDbPaths: [dbPath],
      opencodeLegacyDirs: [legacyDir],
      ownerUserId: 'u1',
      ownerKeyId: 'k1',
    })
    expect(first.byAgent).toEqual({ opencode: 2 })
    expect(first.added).toBe(2)
    expect(first.scannedFiles).toBe(1)
    const second = collectLocalSessionUsage({
      env,
      roots: {
        'claude-code': [],
        codex: [],
        pi: [],
        'oh-my-pi': [],
        'gemini-cli': [],
      },
      opencodeDbPaths: [dbPath],
      opencodeLegacyDirs: [legacyDir],
      ownerUserId: 'u1',
      ownerKeyId: 'k1',
    })
    expect(second.added).toBe(0)
    expect(second.skipped).toBe(2)
    expect(second.writtenTo).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
