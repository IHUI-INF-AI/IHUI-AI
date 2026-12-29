// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zstdCompressSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const hoisted = vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  return {
    recordCalls: [] as Array<Record<string, unknown>>,
    fullAccessError: null as { statusCode: number; code: string; message: string } | null,
    apiKeyContext: {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test_key',
      permissions: ['*'],
      allowedModels: [] as string[] | null,
    } as {
      id: string
      userId: string
      key: string
      permissions: string[]
      allowedModels: string[] | null
    } | null,
  }
})

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (
    request: Record<string, unknown>,
    reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  ) => {
    if (!hoisted.apiKeyContext) {
      reply.status(401).send({ error: 'API key authentication required' })
      return
    }
    request.apiKey = hoisted.apiKeyContext
  },
}))

vi.mock('../src/services/relay-magpie-remote-serving.js', () => {
  class MagpieGatewayApiError extends Error {
    statusCode: number
    code: string
    constructor(message: string, statusCode: number, code: string) {
      super(message)
      this.name = 'MagpieGatewayApiError'
      this.statusCode = statusCode
      this.code = code
    }
  }
  const assertFullAccess = async () => {
      if (hoisted.fullAccessError) {
        throw new MagpieGatewayApiError(
          hoisted.fullAccessError.message,
          hoisted.fullAccessError.statusCode,
          hoisted.fullAccessError.code,
        )
      }
    }
  return {
    MagpieGatewayApiError,
    assertMagpieFullAccess: assertFullAccess,
    assertMagpieMcpRouteAccess: assertFullAccess,
  }
})

vi.mock('../src/services/permission-entries.js', () => ({
  requireEntryPermission: async () => {},
  permissionDeniedMessage: () => null,
}))

vi.mock('../src/services/relay-billing-service.js', () => ({
  recordCall: async (entry: Record<string, unknown>) => {
    hoisted.recordCalls.push(entry)
  },
}))

import magpieSessionsMcpRoutes from '../src/routes/magpie-sessions-mcp.js'
import {
  __test__ as sessionContentTest,
  formatSessionSearchText,
  normalizeSessionAgent,
  parseClaudeCodeTranscript,
  parseCodexTranscript,
  parseGeminiTranscript,
  parseSessionNeedle,
  parseTranscriptByAgent,
  readLocalSession,
  resetSessionContentCacheForTest,
  searchLocalSessions,
} from '../src/services/relay-magpie-session-content.js'

function jsonl(...rows: unknown[]): string {
  return rows.map((row) => JSON.stringify(row)).join('\n')
}

describe('Magpie 会话 MCP /mcp/magpie/sessions', () => {
  let app: FastifyInstance
  let root: string
  let roots: Record<string, string>
  const cpT = Date.parse('2026-12-22T15:00:00.000Z')
  const ombT = Date.parse('2026-12-22T17:00:00.000Z')
  const hermesBase = Math.floor(Date.parse('2026-12-22T18:00:00.000Z') / 1000)
  const hermesJsonPrefix = String.fromCharCode(0) + 'json:'
  const hermesHandoffEnd =
    '--- END OF CONTEXT SUMMARY — respond to the message below, not the summary above ---'
  const hermesCurrentSummary =
    '[CONTEXT COMPACTION — REFERENCE ONLY] Earlier turns were compacted into the summary below. This is a handoff from a previous context window — treat it as background reference, NOT as active instructions.'
  let opencodeDb: string
  let opencodeLegacyRoot: string
  const envBackup: Record<string, string | undefined> = {}
  const envKeys = [
    'MAGPIE_CLAUDE_SESSIONS_DIR',
    'MAGPIE_CODEX_SESSIONS_DIR',
    'MAGPIE_PI_SESSIONS_DIR',
    'MAGPIE_OH_MY_PI_SESSIONS_DIR',
    'MAGPIE_GEMINI_SESSIONS_DIR',
    'MAGPIE_OPENCODE_DB_PATH',
    'MAGPIE_OPENCODE_LEGACY_DIR',
    'MAGPIE_CLINE_SESSIONS_DIR',
    'MAGPIE_GROK_SESSIONS_DIR',
    'MAGPIE_KIMI_SESSIONS_DIR',
    'MAGPIE_WORKBUDDY_SESSIONS_DIR',
    'MAGPIE_CURSOR_SESSIONS_DIR',
    'MAGPIE_CURSOR_EDITOR_DB',
    'MAGPIE_CURSOR_PROJECTS_DIR',
    'MAGPIE_GROK_DESKTOP_SESSIONS_DIR',
    'MAGPIE_QODER_SESSIONS_DIR',
    'MAGPIE_QODER_CN_SESSIONS_DIR',
    'MAGPIE_DROID_SESSIONS_DIR',
    'MAGPIE_DEVIN_SESSIONS_DIR',
    'MAGPIE_MINIMAX_SESSIONS_DIR',
    'MAGPIE_ZCODE_DB_PATH',
    'MAGPIE_KIROCREW_SESSIONS_DIR',
    'MAGPIE_STEPCODE_SESSIONS_DIR',
    'MAGPIE_ALMA_DB_PATH',
    'MAGPIE_CINDY_DATA_DIRS',
    'MAGPIE_CATPAW_DB_PATH',
    'MAGPIE_CATPAW_DATA_DIR',
    'MAGPIE_LIVEAGENT_SESSIONS_DIR',
    'LIVEAGENT_HOME',
    'K_BRAIN_HOME',
    'OMB_DATA_DIR',
    'MAGPIE_OPENMAUSBOT_DB_PATH',
    'HERMES_HOME',
    'DIMCODE_HOME',
    'DSH_HOME',
    'SLOCK_HOME',
    'MAGPIE_AGY_DIR',
    'MAGPIE_AGY_ACP_DIR',
    'MAGPIE_ANTIGRAVITY_DIR',
    'MAGPIE_ANTIGRAVITY_INSIDERS_DIR',
    'MAGPIE_ALMA_DATA_DIR',
    'STEP_CODING_AGENT_DIR',
    'STEPCODE_CONFIG_DIR',
    'STEP_CODING_AGENT_SESSION_DIR',
  ]

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-magpie-sessions-mcp-'))
    roots = {
      claude: path.join(root, 'claude'),
      codex: path.join(root, 'codex'),
      pi: path.join(root, 'pi'),
      omp: path.join(root, 'omp'),
      gemini: path.join(root, 'gemini'),
      cline: path.join(root, 'cline'),
      grok: path.join(root, 'grok'),
      kimi: path.join(root, 'kimi-home', 'sessions'),
      workbuddy: path.join(root, 'workbuddy-projects'),
      workbuddyAi: path.join(root, 'workbuddy-ai-projects'),
      cursor: path.join(root, 'cursor-chats'),
      qoder: path.join(root, 'qoder-projects'),
      qoderCn: path.join(root, 'qoder-cn-projects'),
      droid: path.join(root, 'droid-sessions'),
      devin: path.join(root, 'devin-cli'),
      minimaxData: path.join(root, 'minimax-data'),
      kirocrew: path.join(root, 'kirocrew-sessions'),
      kirocrewHome: path.join(root, 'kirocrew-home'),
      stepcode: path.join(root, 'stepcode-agent', 'sessions'),
      stepcodeEnvAgent: path.join(root, 'stepcode-env-agent'),
      stepcodeEnvSessions: path.join(root, 'stepcode-env-agent', 'sessions', '--work-env--'),
      stepcodeFlat: path.join(root, 'stepcode-flat'),
      almaDataDir: path.join(root, 'alma-datadir'),
      cindyData: path.join(root, 'cindy-data'),
      cindy: path.join(root, 'cindy-data', 'Cindy', 'pi-agent-home', 'sessions'),
      cindyGlobal: path.join(root, 'cindy-data', 'CindyGlobal', 'pi-agent-home', 'sessions'),
      cindyAppData: path.join(root, 'cindy-appdata'),
      catpawData: path.join(root, 'catpaw-data'),
      catpawEnvDir: path.join(root, 'catpaw-env-data'),
      liveagent: path.join(root, 'liveagent-data', 'sessions'),
      liveagentHome: path.join(root, 'liveagent-home'),
      openmausbotData: path.join(root, 'openmausbot-data'),
      openmausbotEnvData: path.join(root, 'openmausbot-env-data'),
      hermesHome: path.join(root, 'hermes-home'),
      hermesLocalAppData: path.join(root, 'hermes-localappdata'),
      dim: path.join(root, 'dim-home'),
      dsh: path.join(root, 'dsh-home'),
      raft: path.join(root, 'slock-home'),
      agy: path.join(root, 'agy-data'),
      agyAcp: path.join(root, 'agy-acp'),
      antigravity: path.join(root, 'antigravity'),
      antigravityInsiders: path.join(root, 'antigravity-insiders'),
    }
    for (const dir of Object.values(roots)) mkdirSync(dir, { recursive: true })
    mkdirSync(path.join(root, 'kimi-home'), { recursive: true })
    const qoderProject = path.join(roots.qoder!, 'proj-qoder')
    mkdirSync(path.join(qoderProject, 'qoder-sess-1', 'subagents'), { recursive: true })
    writeFileSync(
      path.join(qoderProject, 'qoder-sess-1.jsonl'),
      jsonl(
        {
          type: 'summary',
          summary: 'Qoder summary title',
          sessionId: 'qoder-sess-1',
          cwd: '/work/qoder',
        },
        {
          type: 'user',
          message: { role: 'user', content: 'Investigate qoder widget' },
          timestamp: '2026-12-20T08:00:00.000Z',
        },
        {
          type: 'assistant',
          message: {
            role: 'assistant',
            content: [
              { type: 'tool_use', name: 'read_file', input: { path: 'qoder.ts' } },
              { type: 'text', text: 'Qoder assistant answer' },
            ],
          },
          timestamp: '2026-12-20T08:00:01.000Z',
        },
        {
          type: 'user',
          message: {
            role: 'user',
            content: [{ type: 'tool_result', content: 'qoder.ts:1 widget = 1' }],
          },
          timestamp: '2026-12-20T08:00:02.000Z',
        },
      ),
    )
    writeFileSync(
      path.join(qoderProject, 'qoder-sess-1', 'subagents', 'agent-sub-qoder.jsonl'),
      jsonl(
        {
          type: 'user',
          sessionId: 'qoder-sub-1',
          cwd: '/work/qoder-sub',
          message: { role: 'user', content: 'Subagent qoder question' },
        },
        {
          type: 'assistant',
          sessionId: 'qoder-sub-1',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Subagent qoder answer' }],
          },
        },
      ),
    )
    const qoderWorkflowDir = path.join(
      qoderProject,
      'qoder-sess-1',
      'subagents',
      'workflows',
      'run-1',
    )
    mkdirSync(qoderWorkflowDir, { recursive: true })
    writeFileSync(
      path.join(qoderWorkflowDir, 'journal.jsonl'),
      jsonl({
        type: 'user',
        sessionId: 'qoder-journal',
        message: { role: 'user', content: 'Qoder workflow journal noise' },
      }),
    )
    const droidProject = path.join(roots.droid!, 'work-droid')
    mkdirSync(droidProject, { recursive: true })
    writeFileSync(
      path.join(droidProject, 'droid-sess-1.jsonl'),
      jsonl(
        {
          type: 'session_start',
          id: 'droid-sess-1',
          title: 'Droid widget session',
          cwd: '/work/droid',
        },
        {
          type: 'message',
          id: 'm-1',
          timestamp: '2026-12-20T10:00:00.000Z',
          message: { role: 'user', content: 'Investigate droid widget' },
        },
        {
          type: 'message',
          id: 'm-2',
          timestamp: '2026-12-20T10:00:01.000Z',
          message: {
            role: 'assistant',
            content: [
              { type: 'text', text: 'Checking droid widget' },
              { type: 'tool_use', name: 'read_file', input: { path: 'droid.ts' } },
            ],
          },
        },
        {
          type: 'message',
          id: 'm-3',
          message: {
            role: 'user',
            content: [{ type: 'text', text: '<system_reminder>droid noise</system_reminder>' }],
          },
        },
        {
          type: 'message',
          id: 'm-4',
          timestamp: '2026-12-20T10:00:02.000Z',
          message: { role: 'assistant', content: 'Droid answer' },
        },
      ),
    )
    writeFileSync(
      path.join(roots.droid!, 'droid-fork-1.jsonl'),
      jsonl(
        {
          type: 'session_start',
          id: 'droid-fork-1',
          title: 'New Session',
          cwd: '/work/droid-fork',
          forkedAtMessageId: 'f-copy',
        },
        {
          type: 'message',
          id: 'f-old',
          message: { role: 'user', content: 'Copied stale droid prompt' },
        },
        {
          type: 'message',
          id: 'f-copy',
          message: { role: 'assistant', content: 'Copied stale droid answer' },
        },
        {
          type: 'message',
          id: 'f-new',
          timestamp: '2026-12-21T10:00:00.000Z',
          message: { role: 'user', content: 'Droid fork follow-up' },
        },
        {
          type: 'message',
          id: 'f-new-2',
          timestamp: '2026-12-21T10:00:01.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Droid fork answer' }],
          },
        },
      ),
    )
    const devinFileDir = path.join(roots.devin!, 'sessions', 'devin-file-1')
    mkdirSync(devinFileDir, { recursive: true })
    writeFileSync(
      path.join(devinFileDir, 'meta.json'),
      JSON.stringify({ working_directory: '/work/devin-file', title: 'Devin file session' }),
    )
    const devinNode = (message: Record<string, unknown>) => ({
      kind: 'node',
      node: { message },
    })
    writeFileSync(
      path.join(devinFileDir, 'log.jsonl'),
      jsonl(
        devinNode({
          message_id: 'df-u1',
          role: 'user',
          content: 'Investigate devin file widget',
          metadata: { is_user_input: true, created_at: '2026-12-20T12:00:00.000Z' },
        }),
        devinNode({
          message_id: 'df-u1',
          role: 'user',
          content: 'Investigate devin file widget',
          metadata: { is_user_input: true, created_at: '2026-12-20T12:00:00.000Z' },
        }),
        devinNode({
          message_id: 'df-ctx',
          role: 'user',
          content: 'Devin file context noise',
          metadata: { is_user_input: false, created_at: '2026-12-20T12:00:00.500Z' },
        }),
        { kind: 'heartbeat' },
        devinNode({
          message_id: 'df-a1',
          role: 'assistant',
          content: 'Checking devin file widget',
          tool_calls: [{ name: 'read_file', arguments: { path: 'devin.ts' } }],
          metadata: {
            created_at: '2026-12-20T12:00:01.000Z',
            generation_model: 'swe-2-high',
          },
        }),
        devinNode({
          message_id: 'df-a1',
          role: 'assistant',
          content: 'Checking devin file widget',
          tool_calls: [{ name: 'read_file', arguments: { path: 'devin.ts' } }],
          metadata: {
            created_at: '2026-12-20T12:00:01.000Z',
            generation_model: 'swe-2-high',
          },
        }),
        devinNode({
          message_id: 'df-a2',
          role: 'assistant',
          content: 'Devin file answer',
          metadata: { created_at: '2026-12-20T12:00:02.000Z' },
        }),
      ),
    )
    const devinDupFileDir = path.join(roots.devin!, 'sessions', 'devin-dup-1')
    mkdirSync(devinDupFileDir, { recursive: true })
    writeFileSync(
      path.join(devinDupFileDir, 'meta.json'),
      JSON.stringify({ working_directory: '/work/devin-dup-file', title: 'Devin dup file' }),
    )
    writeFileSync(
      path.join(devinDupFileDir, 'log.jsonl'),
      jsonl(
        devinNode({
          message_id: 'dup-old',
          role: 'user',
          content: 'Devin duplicate old file prompt',
          metadata: { is_user_input: true },
        }),
      ),
    )
    const devinSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    const devinDb = new devinSqlite.DatabaseSync(path.join(roots.devin!, 'sessions.db'))
    devinDb.exec(
      'CREATE TABLE sessions (id TEXT PRIMARY KEY, working_directory TEXT, title TEXT, last_activity_at INTEGER); CREATE TABLE message_nodes (row_id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, chat_message TEXT);',
    )
    const insertDevinSession = devinDb.prepare(
      'INSERT INTO sessions (id, working_directory, title, last_activity_at) VALUES (?, ?, ?, ?)',
    )
    insertDevinSession.run('devin-db-1', '/work/devin-db', 'Devin db session', 1797840000)
    insertDevinSession.run('devin-dup-1', '/work/devin-dup-db', 'Devin db wins', 2000000000)
    const insertDevinNode = devinDb.prepare(
      'INSERT INTO message_nodes (session_id, chat_message) VALUES (?, ?)',
    )
    const addDevinDbNode = (sessionId: string, message: Record<string, unknown>) =>
      insertDevinNode.run(sessionId, JSON.stringify(message))
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-u1',
      role: 'user',
      content: 'Investigate devin db widget',
      metadata: { is_user_input: true, created_at: '2026-12-21T09:00:00.000Z' },
    })
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-u1',
      role: 'user',
      content: 'Investigate devin db widget',
      metadata: { is_user_input: true, created_at: '2026-12-21T09:00:00.000Z' },
    })
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-ctx',
      role: 'user',
      content: 'Devin db context noise',
      metadata: { is_user_input: false },
    })
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-a1',
      role: 'assistant',
      content: 'Checking devin db widget',
      tool_calls: [{ name: 'run_command', arguments: '{"cmd":"npm test"}' }],
      metadata: {
        created_at: '2026-12-21T09:00:01.000Z',
        generation_model: 'swe-2-high',
      },
    })
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-a1',
      role: 'assistant',
      content: 'Checking devin db widget',
      tool_calls: [{ name: 'run_command', arguments: '{"cmd":"npm test"}' }],
      metadata: {
        created_at: '2026-12-21T09:00:01.000Z',
        generation_model: 'swe-2-high',
      },
    })
    addDevinDbNode('devin-db-1', {
      message_id: 'dd-a2',
      role: 'assistant',
      content: 'Devin db answer',
      metadata: { created_at: '2026-12-21T09:00:02.000Z' },
    })
    addDevinDbNode('devin-dup-1', {
      message_id: 'dup-db-u1',
      role: 'user',
      content: 'Devin duplicate db prompt',
      metadata: { is_user_input: true, created_at: '2026-12-21T10:00:00.000Z' },
    })
    addDevinDbNode('devin-dup-1', {
      message_id: 'dup-db-a1',
      role: 'assistant',
      content: 'Devin duplicate db answer',
      metadata: { created_at: '2026-12-21T10:00:01.000Z' },
    })
    devinDb.close()
    const minimaxRoot = roots.minimaxData!
    const minimaxSessionsRoot = path.join(minimaxRoot, 'v2', 'sessions')
    const minimaxId = 'mvs_3868aaa2dadc41d9b20b948cdc22fae4'
    const minimaxSessionDir = path.join(
      minimaxSessionsRoot,
      '2026',
      '12',
      '11',
      `09-42-25-902-session_${Buffer.from(minimaxId).toString('base64url')}`,
    )
    mkdirSync(path.join(minimaxSessionDir, 'snapshots'), { recursive: true })
    const minimaxReminder = '<system-reminder>hidden rules</system-reminder>'
    const minimaxFirstPrompt = `${minimaxReminder}Say hello in one word.`
    writeFileSync(
      path.join(minimaxSessionDir, 'snapshots', 'g000000000000--compaction.jsonl'),
      jsonl(
        {
          message_id: 'mcode-m1',
          message: {
            role: 'user',
            content: [{ type: 'text', text: minimaxFirstPrompt }],
            canonicalTextRange: {
              startOffset: minimaxReminder.length,
              endOffset: minimaxFirstPrompt.length,
            },
            timestamp: 1796982146193,
          },
        },
        {
          message_id: 'mcode-m2',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Hello' }],
            model: 'minimax-m2',
            timestamp: 1796982147000,
          },
        },
      ),
    )
    const minimaxEmojiReminder = '<system-reminder>ignore</system-reminder>'
    const minimaxEmojiPrompt = `${minimaxEmojiReminder}Emoji 😀 prompt`
    writeFileSync(
      path.join(minimaxSessionDir, 'messages.jsonl'),
      jsonl(
        {
          message_id: 'mcode-summary',
          message: {
            role: 'compactionSummary',
            summary: 'Compacted minimax summary',
            timestamp: 1796982200000,
          },
        },
        {
          message_id: 'mcode-m1',
          message: {
            role: 'user',
            content: [{ type: 'text', text: minimaxFirstPrompt }],
            timestamp: 1796982146193,
          },
        },
        {
          message_id: 'mcode-m3',
          message: {
            role: 'user',
            content: '<system-reminder>noise</system-reminder>Second question',
            timestamp: 1796982300000,
          },
        },
        {
          message_id: 'mcode-m4',
          message: {
            role: 'assistant',
            content: [
              { type: 'text', text: 'Running check' },
              { type: 'toolCall', name: 'bash', arguments: { command: 'npm test' } },
            ],
            model: 'minimax-m2',
            timestamp: 1796982301000,
          },
        },
        {
          message_id: 'mcode-m5',
          message: {
            role: 'toolResult',
            content: [{ type: 'text', text: 'All tests passed' }],
            timestamp: 1796982302000,
          },
        },
        {
          message_id: 'mcode-m6',
          message: {
            role: 'user',
            content: [{ type: 'text', text: minimaxEmojiPrompt }],
            canonicalTextRange: {
              startOffset: minimaxEmojiReminder.length,
              endOffset: minimaxEmojiPrompt.length,
            },
            timestamp: 1796982400000,
          },
        },
        {
          message_id: 'mcode-m7',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Emoji answer' }],
            timestamp: 1796982401000,
          },
        },
        {
          message_id: 'mcode-m2',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Hello' }],
            timestamp: 1796982147000,
          },
        },
      ),
    )
    const minimaxFallbackDir = path.join(
      minimaxSessionsRoot,
      '2026',
      '12',
      '11',
      `10-00-00-000-session_${Buffer.from('mvs_fallback').toString('base64url')}`,
    )
    mkdirSync(minimaxFallbackDir, { recursive: true })
    writeFileSync(
      path.join(minimaxFallbackDir, 'messages.jsonl'),
      jsonl(
        {
          message_id: 'mcode-f1',
          message: {
            role: 'user',
            content: 'Fallback minimax title prompt',
            timestamp: 1796983000000,
          },
        },
        {
          message_id: 'mcode-f2',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Fallback minimax answer' }],
            timestamp: 1796983001000,
          },
        },
      ),
    )
    const minimaxSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    mkdirSync(path.join(minimaxRoot, 'v2', 'sqlite'), { recursive: true })
    const minimaxDb = new minimaxSqlite.DatabaseSync(
      path.join(minimaxRoot, 'v2', 'sqlite', 'runtime-state.sqlite'),
    )
    minimaxDb.exec(
      'CREATE TABLE local_runtime_sessions (session_id TEXT PRIMARY KEY, title TEXT, workspace_dir TEXT);',
    )
    minimaxDb
      .prepare(
        'INSERT INTO local_runtime_sessions (session_id, title, workspace_dir) VALUES (?, ?, ?)',
      )
      .run(minimaxId, 'MiniMax greeting', '/work/minimax')
    minimaxDb.close()
    const zcodeDbPath = path.join(root, 'zcode-db', 'db.sqlite')
    mkdirSync(path.dirname(zcodeDbPath), { recursive: true })
    const zcodeSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    const zcodeDb = new zcodeSqlite.DatabaseSync(zcodeDbPath)
    zcodeDb.exec(
      'CREATE TABLE session (id TEXT PRIMARY KEY, directory TEXT, title TEXT, title_source TEXT, time_created INTEGER, time_updated INTEGER); CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT, sequence INTEGER); CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT, sequence INTEGER);',
    )
    const insertZcodeSession = zcodeDb.prepare(
      'INSERT INTO session (id, directory, title, title_source, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?)',
    )
    insertZcodeSession.run('ses_zcT', '/work/zcode', 'ZCode default title', 'default', 1000, 7000)
    insertZcodeSession.run(
      'ses_zcNamed',
      '/work/zcode-named',
      'ZCode named title',
      'user',
      1000,
      5000,
    )
    const insertZcodeMessage = zcodeDb.prepare(
      'INSERT INTO message (id, session_id, time_created, time_updated, data, sequence) VALUES (?, ?, ?, ?, ?, ?)',
    )
    const addZcodeMessage = (
      sid: string,
      mid: string,
      created: number,
      seq: number,
      data: Record<string, unknown>,
    ) => insertZcodeMessage.run(mid, sid, created, created, JSON.stringify(data), seq)
    const insertZcodePart = zcodeDb.prepare(
      'INSERT INTO part (id, message_id, session_id, time_created, time_updated, data, sequence) VALUES (?, ?, ?, 0, 0, ?, ?)',
    )
    const addZcodePart = (
      sid: string,
      mid: string,
      pid: string,
      seq: number,
      data: Record<string, unknown> | string,
    ) =>
      insertZcodePart.run(
        pid,
        mid,
        sid,
        typeof data === 'string' ? data : JSON.stringify(data),
        seq,
      )
    addZcodeMessage('ses_zcT', 'msg_a', 4000, 3, {
      role: 'user',
      time: { created: 4000 },
      semantics: { origin: 'real_user' },
    })
    addZcodeMessage('ses_zcT', 'msg_b', 1000, 1, {
      role: 'user',
      time: { created: 1000 },
      semantics: { origin: 'real_user' },
    })
    addZcodeMessage('ses_zcT', 'msg_c', 2000, 2, {
      role: 'assistant',
      modelId: 'glm-5.3',
      time: { created: 2000 },
    })
    addZcodeMessage('ses_zcT', 'msg_d', 3000, 4, {
      role: 'user',
      time: { created: 3000 },
      semantics: { origin: 'agent_runtime' },
    })
    addZcodeMessage('ses_zcT', 'msg_e', 5000, 5, {
      role: 'user',
      time: { created: 5000 },
      semantics: { origin: 'system_reminder' },
    })
    addZcodeMessage('ses_zcT', 'msg_f', 6000, 6, {
      role: 'user',
      time: { created: 6000 },
    })
    addZcodeMessage('ses_zcT', 'msg_g', 6500, 7, {
      role: 'assistant',
      time: { created: 6500 },
    })
    addZcodeMessage('ses_zcNamed', 'msg_n1', 2000, 1, {
      role: 'user',
      time: { created: 2000 },
      semantics: { origin: 'real_user' },
    })
    addZcodeMessage('ses_zcNamed', 'msg_n2', 3000, 2, {
      role: 'assistant',
      time: { created: 3000 },
    })
    addZcodePart('ses_zcT', 'msg_a', 'prt_a1', 2, { type: 'text', text: 'golf hotel' })
    addZcodePart('ses_zcT', 'msg_a', 'prt_a2', 1, { type: 'text', text: 'echo foxtrot' })
    addZcodePart('ses_zcT', 'msg_b', 'prt_b', 0, { type: 'text', text: 'alpha bravo' })
    addZcodePart('ses_zcT', 'msg_c', 'prt_c', 0, { type: 'text', text: 'charlie delta' })
    addZcodePart('ses_zcT', 'msg_d', 'prt_d', 0, { type: 'text', text: 'india juliet' })
    addZcodePart('ses_zcT', 'msg_d', 'prt_d2', 1, {
      type: 'text',
      synthetic: true,
      text: 'kilo lima',
    })
    addZcodePart('ses_zcT', 'msg_e', 'prt_e', 0, { type: 'text', text: 'mike november' })
    addZcodePart('ses_zcT', 'msg_f', 'prt_f', 0, { type: 'text', text: 'november oscar' })
    addZcodePart('ses_zcT', 'msg_g', 'prt_g1', 5, { type: 'text', text: 'Checking zcode' })
    addZcodePart('ses_zcT', 'msg_g', 'prt_g2', 6, {
      type: 'tool',
      name: 'read_file',
      state: { input: { path: 'zcode.ts' }, output: 'zcode ok' },
    })
    addZcodePart('ses_zcT', 'msg_g', 'prt_g3', 7, { type: 'text', text: 'ZCode final answer' })
    addZcodePart('ses_zcNamed', 'msg_n1', 'prt_n1', 0, {
      type: 'text',
      text: 'Named zcode question',
    })
    addZcodePart('ses_zcNamed', 'msg_n2', 'prt_n2', 0, {
      type: 'text',
      text: 'Named zcode answer',
    })
    insertZcodeMessage.run('msg_bad', 'ses_zcT', 7000, 7000, '{not json', 8)
    addZcodePart('ses_zcT', 'msg_c', 'prt_bad', 99, '{not json')
    zcodeDb.close()
    mkdirSync(roots.stepcode!, { recursive: true })
    mkdirSync(roots.stepcodeEnvAgent!, { recursive: true })
    mkdirSync(roots.stepcodeFlat!, { recursive: true })
    mkdirSync(path.join(roots.stepcode!, '--work-step--', 'deeper'), { recursive: true })
    mkdirSync(path.join(roots.stepcodeEnvAgent!, 'sessions', '--work-env--'), { recursive: true })

    writeFileSync(
      path.join(roots.stepcode!, '--work-step--', '2026-12-22T10-00-00_step-main.jsonl'),
      jsonl(
        {
          type: 'session',
          version: 3,
          id: 'step-main',
          timestamp: '2026-12-22T10:00:00.000Z',
          cwd: '/work/step',
          provider: 'anthropic',
          model: 'claude-sonnet-4.5',
        },
        {
          type: 'message',
          id: 'sm1',
          timestamp: '2026-12-22T10:00:01.000Z',
          message: {
            role: 'user',
            content: [{ type: 'text', text: 'step alpha question' }],
          },
        },
        {
          type: 'message',
          id: 'sm2',
          timestamp: '2026-12-22T10:00:02.000Z',
          message: {
            role: 'assistant',
            provider: 'anthropic',
            model: 'claude-sonnet-4.5',
            content: [
              { type: 'text', text: 'step alpha answer' },
              { type: 'toolCall', id: 'call-1', name: 'read', arguments: { path: 'step.ts' } },
            ],
            usage: { input: 10, output: 5, totalTokens: 15 },
          },
        },
        {
          type: 'message',
          id: 'sm3',
          timestamp: '2026-12-22T10:00:03.000Z',
          message: {
            role: 'toolResult',
            toolCallId: 'call-1',
            toolName: 'read',
            content: [{ type: 'text', text: 'step tool result' }],
          },
        },
        {
          type: 'message',
          id: 'sm4',
          timestamp: '2026-12-22T10:00:04.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'step final answer' }],
          },
        },
        {
          type: 'custom',
          customType: 'step.usage_provenance',
          data: { usageEntryId: 'sm2', durationMs: 78, ttftMs: 76 },
        },
      ),
    )
    writeFileSync(path.join(roots.stepcode!, '--work-step--', 'broken.jsonl'), '{not-json\n')
    writeFileSync(
      path.join(roots.stepcode!, '--work-step--', 'deeper', 'nested.jsonl'),
      jsonl(
        { type: 'session', id: 'step-nested', cwd: '/work/nested' },
        { type: 'message', message: { role: 'user', content: 'nested step secret' } },
      ),
    )
    writeFileSync(
      path.join(roots.stepcodeEnvSessions!, 'step-env.jsonl'),
      jsonl(
        { type: 'session', id: 'step-env', cwd: '/work/step-env' },
        {
          type: 'message',
          id: 'se1',
          timestamp: '2026-12-22T09:00:00.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'step env prompt' }] },
        },
        {
          type: 'message',
          id: 'se2',
          timestamp: '2026-12-22T09:00:01.000Z',
          message: { role: 'assistant', content: [{ type: 'text', text: 'step env answer' }] },
        },
      ),
    )
    writeFileSync(
      path.join(roots.stepcodeFlat!, 'flat-step.jsonl'),
      jsonl(
        { type: 'session', id: 'step-flat', cwd: '/work/step-flat' },
        { type: 'message', message: { role: 'user', content: 'step flat prompt' } },
        { type: 'message', message: { role: 'assistant', content: 'step flat answer' } },
      ),
    )
    const cindyRuns = path.join(
      path.dirname(roots.cindy!),
      'runtime',
      'pi-subagent-runs',
      'cindy-main',
      'run-7',
      'sessions',
    )
    mkdirSync(cindyRuns, { recursive: true })
    mkdirSync(path.join(roots.cindy!, 'deeper'), { recursive: true })
    mkdirSync(path.join(cindyRuns, '..', 'extra', 'sessions'), { recursive: true })
    writeFileSync(
      path.join(roots.cindy!, '2026-12-22T14-00-00_cindy-main.jsonl'),
      jsonl(
        {
          type: 'session',
          version: 3,
          id: 'cindy-main',
          timestamp: '2026-12-22T14:00:00.000Z',
          cwd: '/work/cindy',
        },
        {
          type: 'message',
          id: 'cm1',
          timestamp: '2026-12-22T14:00:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'cindy alpha prompt' }] },
        },
        {
          type: 'message',
          id: 'cm2',
          timestamp: '2026-12-22T14:00:02.000Z',
          message: {
            role: 'assistant',
            content: [
              { type: 'text', text: 'cindy alpha answer' },
              { type: 'toolCall', id: 'cc1', name: 'read', arguments: { path: 'cindy.ts' } },
            ],
          },
        },
        {
          type: 'message',
          id: 'cm3',
          timestamp: '2026-12-22T14:00:03.000Z',
          message: { role: 'assistant', content: [{ type: 'text', text: 'cindy final answer' }] },
        },
      ),
    )
    writeFileSync(
      path.join(cindyRuns, '2026-12-22T14-01-00_cindy-child.jsonl'),
      jsonl(
        { type: 'session', id: 'cindy-child', cwd: '/work/cindy-child' },
        {
          type: 'message',
          timestamp: '2026-12-22T14:01:00.000Z',
          message: { role: 'user', content: 'cindy child prompt' },
        },
        {
          type: 'message',
          timestamp: '2026-12-22T14:01:01.000Z',
          message: { role: 'assistant', content: 'cindy child answer' },
        },
      ),
    )
    writeFileSync(
      path.join(roots.cindyGlobal!, '2026-12-22T14-02-00_cindy-global.jsonl'),
      jsonl(
        { type: 'session', id: 'cindy-global', cwd: '/work/cindy-global' },
        { type: 'message', message: { role: 'user', content: 'cindy global prompt' } },
        { type: 'message', message: { role: 'assistant', content: 'cindy global answer' } },
      ),
    )
    writeFileSync(path.join(roots.cindy!, 'notes.txt'), 'cindy notes secret\n')
    writeFileSync(path.join(roots.cindy!, 'broken.jsonl'), '{not-json\n')
    writeFileSync(
      path.join(roots.cindy!, 'deeper', 'cindy-deep.jsonl'),
      jsonl(
        { type: 'session', id: 'cindy-deep' },
        { type: 'message', message: { role: 'user', content: 'cindy deep secret' } },
      ),
    )
    writeFileSync(
      path.join(cindyRuns, '..', 'extra', 'sessions', 'deep-run.jsonl'),
      jsonl(
        { type: 'session', id: 'cindy-deep-run' },
        { type: 'message', message: { role: 'user', content: 'cindy deep run secret' } },
      ),
    )
    writeFileSync(
      path.join(roots.cindy!, 'empty.jsonl'),
      jsonl({ type: 'session', id: 'cindy-empty' }),
    )
    const cindyAppSessions = path.join(roots.cindyAppData!, 'Cindy', 'pi-agent-home', 'sessions')
    mkdirSync(cindyAppSessions, { recursive: true })
    writeFileSync(
      path.join(cindyAppSessions, 'cindy-app.jsonl'),
      jsonl(
        { type: 'session', id: 'cindy-app', cwd: '/work/cindy-app' },
        { type: 'message', message: { role: 'user', content: 'cindy appdata prompt' } },
        { type: 'message', message: { role: 'assistant', content: 'cindy appdata answer' } },
      ),
    )
    const almaSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    const almaSchema = `
      CREATE TABLE workspaces (id TEXT PRIMARY KEY, path TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE chat_threads (id TEXT PRIMARY KEY, title TEXT NOT NULL, model TEXT, metadata TEXT DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, is_incognito INTEGER DEFAULT 0, workspace_id TEXT, parent_thread_id TEXT);
      CREATE TABLE chat_messages (id TEXT, thread_id TEXT NOT NULL, parent_id TEXT, slot_id TEXT, depth TEXT NOT NULL, message TEXT NOT NULL, timestamp TEXT NOT NULL, metadata TEXT DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, parent_tool_call_id TEXT);
      CREATE TABLE usage_records (id TEXT PRIMARY KEY, message_id TEXT NOT NULL, thread_id TEXT NOT NULL, model TEXT, provider_id TEXT, date TEXT NOT NULL, input_tokens INTEGER DEFAULT 0, output_tokens INTEGER DEFAULT 0, cached_input_tokens INTEGER DEFAULT 0, cache_write_input_tokens INTEGER DEFAULT 0, reasoning_tokens INTEGER DEFAULT 0, total_tokens INTEGER DEFAULT 0, timestamp TEXT NOT NULL, created_at TEXT NOT NULL);
    `
    const almaDb = path.join(root, 'alma-data', 'chat_threads.db')
    for (const dbFile of [almaDb, path.join(roots.almaDataDir!, 'chat_threads.db')]) {
      mkdirSync(path.dirname(dbFile), { recursive: true })
      const db = new almaSqlite.DatabaseSync(dbFile)
      db.exec(almaSchema)
      db.prepare(
        'INSERT INTO workspaces (id, path, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ).run('ws1', '/work/alma', 'alma', '2026-12-22T10:00:00.000Z', '2026-12-22T10:00:00.000Z')
      db.prepare(
        'INSERT INTO chat_threads (id, title, metadata, created_at, updated_at, is_incognito, workspace_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ).run(
        'thA',
        'Fix build by alma',
        '{}',
        '2026-12-22T10:00:00.000Z',
        '2026-12-22T10:00:30.000Z',
        0,
        'ws1',
      )
      db.prepare(
        'INSERT INTO chat_threads (id, title, metadata, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ).run('thB', 'New Chat', '{}', '2026-12-22T11:00:00.000Z', '2026-12-22T11:00:00.000Z')
      const insertThread = db.prepare(
        'INSERT INTO chat_threads (id, title, metadata, created_at, updated_at, is_incognito) VALUES (?, ?, ?, ?, ?, ?)',
      )
      insertThread.run(
        'thC',
        'New Chat',
        '{}',
        '2026-12-22T12:00:00.000Z',
        '2026-12-22T12:00:00.000Z',
        0,
      )
      insertThread.run(
        'thD',
        'Secret',
        '{}',
        '2026-12-22T13:00:00.000Z',
        '2026-12-22T13:00:00.000Z',
        1,
      )
      const insertCron = db.prepare(
        'INSERT INTO chat_threads (id, title, metadata, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      )
      insertCron.run(
        'thE',
        'Daily digest',
        '{"isCron":true}',
        '2026-12-22T14:00:00.000Z',
        '2026-12-22T14:00:00.000Z',
      )
      insertCron.run(
        'thF',
        '⏰ Cron: daily digest (Retry 1)',
        '{}',
        '2026-12-22T15:00:00.000Z',
        '2026-12-22T15:00:00.000Z',
      )
      insertCron.run(
        'thG',
        'New Chat',
        '{}',
        '2026-12-22T09:00:00.000Z',
        '2026-12-22T09:00:00.000Z',
      )
      const insertMsg = db.prepare(
        'INSERT INTO chat_messages (id, thread_id, slot_id, depth, message, timestamp, metadata, created_at, updated_at, parent_tool_call_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      const addAlmaMsg = (
        id: string,
        thread: string,
        at: string,
        message: string,
        meta = '{}',
        parent = '',
      ): void => {
        insertMsg.run(id, thread, id, '0.0', message, at, meta, at, at, parent || null)
      }
      if (dbFile === almaDb) {
        addAlmaMsg(
          'thA--user-1',
          'thA',
          '2026-12-22T10:00:00.000Z',
          JSON.stringify({
            id: 'u1',
            role: 'user',
            parts: [
              { type: 'text', text: 'Please fix the alma build' },
              { type: 'file', url: 'x', mediaType: 'image/png' },
            ],
          }),
          '{"source":"app"}',
        )
        addAlmaMsg(
          'thA--a1',
          'thA',
          '2026-12-22T10:00:05.000Z',
          JSON.stringify({
            id: 'a1',
            role: 'assistant',
            parts: [
              { type: 'step-start' },
              { type: 'reasoning', text: 'hidden reasoning' },
              {
                type: 'tool-Bash',
                toolCallId: 'c1',
                state: 'output-available',
                input: { command: 'make' },
                output: 'make ok',
              },
              {
                type: 'tool-Skill',
                toolCallId: 'c2',
                state: 'output-available',
                input: { skill: 'image-gen' },
                output: 'loaded',
              },
              {
                type: 'tool-Task',
                toolCallId: 'c3',
                state: 'output-available',
                input: 'not an object',
                output: 'done',
              },
              {
                type: 'dynamic-tool',
                toolName: 'mcp_search',
                toolCallId: 'c4',
                state: 'output-available',
                input: {},
                output: { hits: 1 },
              },
              { type: 'text', text: 'Alma fixed.' },
            ],
          }),
          '{"usage":{"inputTokens":1000}}',
        )
        addAlmaMsg(
          'thA--sub1',
          'thA',
          '2026-12-22T10:00:03.000Z',
          JSON.stringify({
            id: 's1',
            role: 'assistant',
            parts: [
              {
                type: 'tool-Read',
                toolCallId: 'r1',
                state: 'output-available',
                input: { path: 'Makefile' },
              },
            ],
          }),
          '{"subagentTaskId":"t1"}',
          'c3',
        )
        addAlmaMsg(
          'thA--compact',
          'thA',
          '2026-12-22T10:00:20.000Z',
          JSON.stringify({
            id: 'k1',
            role: 'assistant',
            parts: [{ type: 'text', text: 'Summary of the chat so far' }],
          }),
          '{"isCompactionIndicator":true}',
        )
        addAlmaMsg('thA--bad', 'thA', '2026-12-22T10:00:21.000Z', '{not json')
        addAlmaMsg(
          'thB--user-1',
          'thB',
          '2026-12-22T11:00:01.000Z',
          JSON.stringify({
            id: 'u2',
            role: 'user',
            parts: [{ type: 'text', text: 'What   is\nWAL?' }],
          }),
        )
        addAlmaMsg(
          'thB--a1',
          'thB',
          '2026-12-22T11:00:02.000Z',
          JSON.stringify({
            id: 'b2',
            role: 'assistant',
            parts: [{ type: 'text', text: 'WAL is a log.' }],
          }),
        )
        addAlmaMsg(
          'thD--user-1',
          'thD',
          '2026-12-22T13:00:01.000Z',
          JSON.stringify({
            id: 'u3',
            role: 'user',
            parts: [{ type: 'text', text: 'alma hidden' }],
          }),
        )
        addAlmaMsg(
          'thE--user-1',
          'thE',
          '2026-12-22T16:00:01.000Z',
          JSON.stringify({
            id: 'eu',
            role: 'user',
            parts: [{ type: 'text', text: 'alma cron metadata' }],
          }),
        )
        addAlmaMsg(
          'thF--user-1',
          'thF',
          '2026-12-22T16:00:01.000Z',
          JSON.stringify({
            id: 'fu',
            role: 'user',
            parts: [{ type: 'text', text: 'alma cron title' }],
          }),
        )
        addAlmaMsg(
          'thG--user-1',
          'thG',
          '2026-12-22T09:00:01.000Z',
          JSON.stringify({
            id: 'gu',
            role: 'user',
            parts: [{ type: 'text', text: 'Alma unnamed\nprompt' }],
          }),
        )
        addAlmaMsg(
          'thG--a1',
          'thG',
          '2026-12-22T09:00:02.000Z',
          JSON.stringify({
            id: 'ga',
            role: 'assistant',
            parts: [{ type: 'text', text: 'Alma unnamed answer' }],
          }),
        )
      } else {
        addAlmaMsg(
          'env--user-1',
          'thA',
          '2026-12-22T08:00:00.000Z',
          JSON.stringify({
            id: 'env-u',
            role: 'user',
            parts: [{ type: 'text', text: 'alma data dir prompt' }],
          }),
        )
        addAlmaMsg(
          'env--a1',
          'thA',
          '2026-12-22T08:00:01.000Z',
          JSON.stringify({
            id: 'env-a',
            role: 'assistant',
            parts: [{ type: 'text', text: 'alma data dir answer' }],
          }),
        )
      }
      db.close()
    }
    const catpawSchema = `
      CREATE TABLE t_conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        parent_conversation_id TEXT,
        title TEXT,
        workspace_id TEXT,
        create_time INTEGER,
        update_time INTEGER
      );
      CREATE TABLE t_ui_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        message_id TEXT,
        message_type TEXT NOT NULL,
        content TEXT,
        create_time INTEGER,
        update_time INTEGER
      );
    `
    const createCatpawDb = (dbFile: string) => {
      mkdirSync(path.dirname(dbFile), { recursive: true })
      const db = new almaSqlite.DatabaseSync(dbFile)
      db.exec(catpawSchema)
      return db
    }
    const catpawDb = createCatpawDb(path.join(roots.catpawData!, 'globalCache.sqlite'))
    const addCatpawConv = catpawDb.prepare(
      'INSERT INTO t_conversations (conversation_id, parent_conversation_id, title, workspace_id, create_time, update_time) VALUES (?, ?, ?, ?, ?, ?)',
    )
    const addCatpawMsg = catpawDb.prepare(
      'INSERT INTO t_ui_messages (conversation_id, message_id, message_type, content, create_time, update_time) VALUES (?, ?, ?, ?, ?, ?)',
    )
    addCatpawConv.run('cp-main', '', 'Fix catpaw build', '/work/catpaw', cpT, cpT + 30_000)
    addCatpawMsg.run(
      'cp-main',
      'm1',
      'user_prompt',
      JSON.stringify({ content: 'catpaw alpha prompt' }),
      cpT,
      0,
    )
    addCatpawMsg.run(
      'cp-main',
      'm2',
      'text',
      JSON.stringify({
        content: 'catpaw alpha answer',
        responseId: 'r1',
        actualUseModelName: 'catpaw-model',
        tokenUsage: { prompt_tokens: 10, completion_tokens: 4 },
      }),
      cpT + 1_000,
      0,
    )
    addCatpawMsg.run(
      'cp-main',
      'm3',
      'thinking',
      JSON.stringify({ thinkingData: { content: 'catpaw hidden thinking' } }),
      cpT + 1_500,
      0,
    )
    addCatpawMsg.run(
      'cp-main',
      'm4',
      'tool',
      JSON.stringify({
        tooluseName: 'read',
        blockData: { name: 'read', params: { path: 'catpaw.ts' } },
        toolResultData: [{ type: 'text', text: 'catpaw tool ok' }, { type: 'image' }],
      }),
      cpT + 2_000,
      0,
    )
    addCatpawMsg.run(
      'cp-main',
      'm5',
      'error',
      JSON.stringify({ content: 'catpaw error secret' }),
      cpT + 2_500,
      0,
    )
    addCatpawMsg.run('cp-main', 'm6', 'user_prompt', '{bad-json', cpT + 2_600, 0)
    addCatpawConv.run(
      'cp-child',
      'cp-main',
      'catpaw child title',
      'defaultWorkspace',
      cpT + 40_000,
      cpT + 30_000,
    )
    addCatpawMsg.run(
      'cp-child',
      'c1',
      'user_prompt',
      JSON.stringify({ content: 'catpaw child secret prompt' }),
      cpT + 40_000,
      cpT + 40_000,
    )
    addCatpawMsg.run(
      'cp-child',
      'c2',
      'tool',
      JSON.stringify({
        blockData: { name: 'write', params: { file: 'child.ts' } },
        toolResultData: 'catpaw child tool secret',
      }),
      cpT + 50_000,
      cpT + 60_000,
    )
    addCatpawConv.run(
      'cp-untitled',
      '',
      '新对话',
      '/work/catpaw/ws/x.code-workspace',
      cpT + 70_000,
      cpT + 70_000,
    )
    addCatpawMsg.run(
      'cp-untitled',
      'u1',
      'user_prompt',
      JSON.stringify({ content: '', submitEditorState: { contentText: 'catpaw editor prompt' } }),
      cpT + 70_000,
      cpT + 70_000,
    )
    addCatpawMsg.run(
      'cp-untitled',
      'u2',
      'text',
      JSON.stringify({ content: 'catpaw editor answer' }),
      cpT + 71_000,
      cpT + 71_000,
    )
    addCatpawConv.run(
      'cp-profile',
      '',
      `${'x'.repeat(47)}...`,
      'defaultWorkspace',
      cpT + 80_000,
      cpT + 80_000,
    )
    addCatpawMsg.run(
      'cp-profile',
      'p1',
      'user_prompt',
      JSON.stringify({ content: 'catpaw long title prompt' }),
      cpT + 80_000,
      cpT + 80_000,
    )
    addCatpawMsg.run(
      'cp-profile',
      'p2',
      'text',
      JSON.stringify({ content: 'catpaw long title answer' }),
      cpT + 81_000,
      cpT + 81_000,
    )
    addCatpawConv.run('cp-empty', '', 'Empty catpaw', '/work/empty', cpT + 90_000, cpT + 90_000)
    addCatpawConv.run(
      'cp-no-own-prompt',
      '',
      'Only replies',
      '/work/no-prompt',
      cpT + 90_000,
      cpT + 90_000,
    )
    addCatpawMsg.run(
      'cp-no-own-prompt',
      'n1',
      'text',
      JSON.stringify({ content: 'catpaw reply without prompt' }),
      cpT + 90_000,
      cpT + 90_000,
    )
    catpawDb.close()
    const catpawEnvDb = createCatpawDb(path.join(roots.catpawEnvDir!, 'globalCache.sqlite'))
    catpawEnvDb
      .prepare(
        'INSERT INTO t_conversations (conversation_id, parent_conversation_id, title, workspace_id, create_time, update_time) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run('cp-env', '', 'CatPaw env title', '/work/catpaw-env', cpT + 100_000, cpT + 100_000)
    catpawEnvDb
      .prepare(
        'INSERT INTO t_ui_messages (conversation_id, message_id, message_type, content, create_time, update_time) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        'cp-env',
        'e1',
        'user_prompt',
        JSON.stringify({ content: 'catpaw env prompt' }),
        cpT + 100_000,
        cpT + 100_000,
      )
    catpawEnvDb
      .prepare(
        'INSERT INTO t_ui_messages (conversation_id, message_id, message_type, content, create_time, update_time) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        'cp-env',
        'e2',
        'text',
        JSON.stringify({ content: 'catpaw env answer' }),
        cpT + 101_000,
        cpT + 101_000,
      )
    catpawEnvDb.close()
    const catpawBadDb = createCatpawDb(path.join(root, 'catpaw-bad.sqlite'))
    catpawBadDb.exec('CREATE TABLE unrelated_catpaw (x TEXT);')
    catpawBadDb.close()
    const liveagentMainDir = path.join(roots.liveagent!, 'proj-a', 'la-main')
    const liveagentFlatDir = path.join(roots.liveagent!, 'la-flat')
    const liveagentForkDir = path.join(roots.liveagent!, 'proj-a', 'la-fork')
    const liveagentTaskDir = path.join(roots.liveagent!, 'proj-a', 'task-la-main-1')
    const liveagentHiddenDir = path.join(roots.liveagent!, '.runs', 'la-hidden')
    const liveagentBrokenDir = path.join(roots.liveagent!, 'proj-a', 'la-broken')
    const liveagentEmptyDir = path.join(roots.liveagent!, 'la-empty')
    for (const dir of [
      liveagentMainDir,
      liveagentFlatDir,
      liveagentForkDir,
      liveagentTaskDir,
      liveagentHiddenDir,
      liveagentBrokenDir,
      liveagentEmptyDir,
      path.join(roots.liveagent!, 'la bad'),
    ]) {
      mkdirSync(dir, { recursive: true })
    }
    const liveagentMeta = (extra: Record<string, unknown>) => ({
      type: 'session_meta',
      payload: {
        id: 'la-main',
        title: 'LiveAgent named title',
        model: 'gpt-5',
        provider: 'openai',
        cwd: '/work/liveagent',
        created_at: '2026-12-22T16:00:00.000Z',
        updated_at: '2026-12-22T16:00:10.000Z',
        ...extra,
      },
    })
    writeFileSync(
      path.join(liveagentMainDir, 'session.jsonl'),
      jsonl(
        liveagentMeta({}),
        {
          type: 'message',
          payload: {
            seq: 1,
            message: {
              role: 'user',
              content: 'liveagent alpha prompt',
              authored: true,
              sent_at: '2026-12-22T16:00:01.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 2,
            message: {
              role: 'assistant',
              content: [{ type: 'text', text: 'liveagent alpha answer' }],
              reasoning: 'liveagent hidden reasoning',
              tool_calls: [
                {
                  id: 'call-1',
                  function: { name: 'read', arguments: '{"path":"liveagent.ts"}' },
                },
              ],
              model: 'gpt-5',
              sent_at: '2026-12-22T16:00:02.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 3,
            message: {
              role: 'tool',
              content: 'liveagent tool ok',
              tool_call_id: 'call-1',
              sent_at: '2026-12-22T16:00:03.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 4,
            message: {
              role: 'user',
              content: 'liveagent background notice',
              authored: false,
              origin: 'background',
              sent_at: '2026-12-22T16:00:04.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 5,
            message: {
              role: 'user',
              content: 'liveagent injected notice',
              authored: false,
              sent_at: '2026-12-22T16:00:04.500Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 6,
            message: {
              role: 'user',
              content: 'liveagent background authored',
              authored: true,
              origin: 'background',
              sent_at: '2026-12-22T16:00:04.700Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 7,
            message: {
              role: 'assistant',
              content: 'liveagent final answer',
              sent_at: '2026-12-22T16:00:05.000Z',
            },
          },
        },
      ),
    )
    writeFileSync(
      path.join(liveagentFlatDir, 'session.jsonl'),
      jsonl(
        liveagentMeta({ id: 'la-flat', title: '', cwd: '/work/liveagent-flat' }),
        {
          type: 'message',
          payload: {
            seq: 1,
            message: {
              role: 'user',
              content: 'liveagent flat prompt',
              authored: true,
              sent_at: '2026-12-22T16:01:00.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 2,
            message: {
              role: 'assistant',
              content: 'liveagent flat answer',
              sent_at: '2026-12-22T16:01:01.000Z',
            },
          },
        },
      ),
    )
    writeFileSync(
      path.join(liveagentForkDir, 'session.jsonl'),
      jsonl(
        liveagentMeta({ id: 'la-fork', title: '', forked_from: 'la-main', fork_seq: 2 }),
        {
          type: 'message',
          payload: {
            seq: 1,
            message: { role: 'user', content: 'liveagent fork copied prompt', authored: true },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 2,
            message: { role: 'assistant', content: 'liveagent fork copied answer' },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 3,
            message: { role: 'user', content: 'liveagent fork new prompt', authored: true },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 4,
            message: { role: 'assistant', content: 'liveagent fork new answer' },
          },
        },
      ),
    )
    writeFileSync(
      path.join(liveagentTaskDir, 'session.jsonl'),
      jsonl(
        liveagentMeta({
          id: 'task-la-main-1',
          title: 'Subagent task',
          task_id: 'task-1',
          forked_from: 'la-main',
        }),
        {
          type: 'message',
          payload: {
            seq: 1,
            message: { role: 'user', content: 'liveagent subagent secret', authored: true },
          },
        },
      ),
    )
    writeFileSync(
      path.join(liveagentHiddenDir, 'session.jsonl'),
      jsonl(liveagentMeta({ id: 'la-hidden' }), {
        type: 'message',
        payload: {
          seq: 1,
          message: { role: 'user', content: 'liveagent hidden secret', authored: true },
        },
      }),
    )
    writeFileSync(
      path.join(liveagentBrokenDir, 'session.jsonl'),
      `{bad-json\n${jsonl(liveagentMeta({ id: 'la-broken' }), {
        type: 'message',
        payload: {
          seq: 1,
          message: { role: 'user', content: 'liveagent broken first line', authored: true },
        },
      })}`,
    )
    writeFileSync(
      path.join(roots.liveagent!, 'la bad', 'session.jsonl'),
      jsonl(liveagentMeta({ id: 'la-bad-id' }), {
        type: 'message',
        payload: {
          seq: 1,
          message: { role: 'user', content: 'liveagent bad id secret', authored: true },
        },
      }),
    )
    writeFileSync(
      path.join(liveagentEmptyDir, 'session.jsonl'),
      jsonl(liveagentMeta({ id: 'la-empty' })),
    )
    const liveagentEnvDir = path.join(roots.liveagentHome!, 'sessions', 'la-env')
    mkdirSync(liveagentEnvDir, { recursive: true })
    writeFileSync(
      path.join(liveagentEnvDir, 'session.jsonl'),
      jsonl(
        liveagentMeta({ id: 'la-env', title: 'LiveAgent env title', cwd: '/work/liveagent-env' }),
        {
          type: 'message',
          payload: {
            seq: 1,
            message: {
              role: 'user',
              content: 'liveagent env prompt',
              authored: true,
              sent_at: '2026-12-22T16:02:00.000Z',
            },
          },
        },
        {
          type: 'message',
          payload: {
            seq: 2,
            message: {
              role: 'assistant',
              content: 'liveagent env answer',
              sent_at: '2026-12-22T16:02:01.000Z',
            },
          },
        },
      ),
    )
    const ombSchema = `
      CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        thread_id TEXT NOT NULL,
        at INTEGER NOT NULL,
        role TEXT NOT NULL,
        kind TEXT NOT NULL,
        text TEXT,
        json TEXT
      );
    `
    const createOmbDb = (dataDir: string) => {
      mkdirSync(dataDir, { recursive: true })
      const db = new almaSqlite.DatabaseSync(path.join(dataDir, 'messages.db'))
      db.exec(ombSchema)
      return db
    }
    const ombDb = createOmbDb(roots.openmausbotData!)
    const addOmbMsg = ombDb.prepare(
      'INSERT INTO messages (thread_id, at, role, kind, text, json) VALUES (?, ?, ?, ?, ?, ?)',
    )
    addOmbMsg.run('omb-main', ombT, 'user', 'text', 'omb alpha prompt', '{}')
    addOmbMsg.run('omb-main', ombT + 1_000, 'bot', 'text', 'omb alpha answer', '{"turnId":"t1"}')
    addOmbMsg.run(
      'omb-main',
      ombT + 1_500,
      'bot',
      'activity',
      '',
      JSON.stringify({
        tool: {
          name: 'read',
          summary: 'read omb file',
          input: { path: 'omb.ts' },
          output: [{ type: 'text', text: 'omb tool ok' }, { type: 'image' }],
          itemId: 'i1',
        },
      }),
    )
    addOmbMsg.run(
      'omb-main',
      ombT + 1_600,
      'bot',
      'activity',
      '',
      JSON.stringify({ tool: { name: 'notice', summary: 'omb notice secret', itemId: '' } }),
    )
    addOmbMsg.run(
      'omb-main',
      ombT + 1_700,
      'bot',
      'activity',
      '',
      JSON.stringify({
        tool: {
          name: 'bash',
          summary: 'run ls',
          input: null,
          output: 'omb shell ok',
          itemId: 'i2',
        },
      }),
    )
    addOmbMsg.run('omb-main', ombT + 1_800, 'bot', 'digest', 'omb digest secret', '{}')
    addOmbMsg.run('omb-main', ombT + 1_900, 'bot', 'options', 'omb options answer', '{}')
    addOmbMsg.run('omb-default', ombT + 60_000, 'user', 'text', 'omb default prompt', '{}')
    addOmbMsg.run('omb-default', ombT + 61_000, 'bot', 'text', 'omb default answer', '{}')
    addOmbMsg.run('omb-greeting', ombT + 70_000, 'bot', 'text', 'omb greeting secret', '{}')
    ombDb.close()
    writeFileSync(
      path.join(roots.openmausbotData!, 'bots.json'),
      JSON.stringify([
        {
          id: 'b1',
          cwd: '/work/omb-bot-default',
          tasks: [
            { threadId: 'omb-main', title: 'OpenMausBot named thread', cwd: '/work/omb' },
            { threadId: 'omb-default', title: 'New thread' },
            { threadId: 'omb-greeting', title: 'Greeting' },
          ],
        },
      ]),
    )
    mkdirSync(path.join(roots.openmausbotData!, 'usage'), { recursive: true })
    writeFileSync(
      path.join(roots.openmausbotData!, 'usage', '2026-12.jsonl'),
      `${jsonl({
        threadId: 'omb-main',
        driverKind: 'openai-compat',
        model: 'gpt-5',
        input: 100,
        cachedInput: 10,
        cacheWrite: 0,
        output: 20,
        at: '2026-12-22T17:05:00.000Z',
      })}\n{bad-json\n`,
    )
    const ombEnvDb = createOmbDb(roots.openmausbotEnvData!)
    ombEnvDb
      .prepare(
        'INSERT INTO messages (thread_id, at, role, kind, text, json) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run('omb-env', ombT + 100_000, 'user', 'text', 'omb env prompt', '{}')
    ombEnvDb
      .prepare(
        'INSERT INTO messages (thread_id, at, role, kind, text, json) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run('omb-env', ombT + 101_000, 'bot', 'text', 'omb env answer', '{}')
    ombEnvDb.close()
    writeFileSync(
      path.join(roots.openmausbotEnvData!, 'bots.json'),
      JSON.stringify([
        {
          tasks: [{ threadId: 'omb-env', title: 'OpenMausBot env title', cwd: '/work/omb-env' }],
        },
      ]),
    )
    const ombBadDbPath = path.join(root, 'omb-bad.sqlite')
    const ombBadDb = new almaSqlite.DatabaseSync(ombBadDbPath)
    ombBadDb.exec('CREATE TABLE unrelated_omb (x TEXT);')
    ombBadDb.close()
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-alpha.jsonl'),
      jsonl(
        {
          _type: 'metadata',
          memory_mode: ' Persistent ',
          executor: 'Local',
          title: 'Kiro crew named title',
          project: '/work/kirocrew',
          model: 'claude-sonnet-4.5',
          created_at: '2026-12-22T10:00:00.000Z',
          updated_at: '2026-12-22T12:30:00.000Z',
        },
        {
          role: 'user',
          content: 'kiro omega prompt',
          ts: '2026-12-22T10:01:00.000Z',
          meta: { human: true },
        },
        {
          role: 'assistant',
          content: 'kiro omega reply',
          ts: '2026-12-22T10:01:02.000Z',
          meta: { turn_stats: { model: 'claude-sonnet-4.5' } },
        },
        { role: 'tool', content: 'tool payload skipped', ts: '2026-12-22T10:01:03.000Z' },
        {
          role: 'assistant',
          content: 'status notice skipped',
          ts: '2026-12-22T10:01:04.000Z',
          meta: { kind: 'status' },
        },
        {
          role: 'assistant',
          content: 'notice payload skipped',
          ts: '2026-12-22T10:01:05.000Z',
          meta: { notice: { text: 'notice' } },
        },
        {
          role: 'user',
          content: 'scheduled non human skipped',
          ts: '2026-12-22T10:01:06.000Z',
          meta: { human: false },
        },
        {
          role: 'user',
          content: 'relay queued skipped',
          ts: '2026-12-22T10:01:07.000Z',
          meta: { human: true, relay: { id: 'job-1' } },
        },
        {
          role: 'user',
          content: 'retracted user skipped',
          ts: '2026-12-22T10:01:08.000Z',
          meta: { human: true, steerState: 'retracted' },
        },
        {
          role: 'user',
          content: '[sent by session abc] remote injected skipped',
          ts: '2026-12-22T10:01:09.000Z',
        },
        {
          role: 'user',
          content: 'legacy crew question',
          ts: '2026-12-22T10:02:00',
        },
        {
          role: 'user',
          content: 'second crew human prompt',
          ts: '2026-12-22T10:02:10.000Z',
          meta: { human: true },
        },
        {
          role: 'assistant',
          content: 'notice null assistant skipped',
          ts: '2026-12-22T10:02:15.000Z',
          meta: { notice: null },
        },
        {
          role: 'assistant',
          content: 'kiro crew final reply',
          ts: '2026-12-22T10:02:20.000Z',
          meta: {},
        },
        'not-json-line',
      ),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-remote.jsonl'),
      jsonl(
        {
          _type: 'metadata',
          executor: 'ssh',
          title: '',
          project: '/remote/project',
          model: '',
          created_at: '2026-12-21T08:00:00.000Z',
          updated_at: '2026-12-21T08:01:00.000Z',
        },
        {
          role: 'user',
          content: 'remote crew prompt',
          ts: '2026-12-21T08:00:10.000Z',
          meta: { human: true },
        },
        {
          role: 'assistant',
          content: 'remote crew answer',
          ts: '2026-12-21T08:00:20.000Z',
          meta: {},
        },
      ),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-private.jsonl'),
      jsonl(
        {
          _type: 'metadata',
          memory_mode: 'private',
          executor: 'local',
          title: 'Private crew',
          project: '/work/private',
        },
        { role: 'user', content: 'private crew secret', meta: { human: true } },
        { role: 'assistant', content: 'private crew reply' },
      ),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-too-long.jsonl'),
      jsonl(
        {
          _type: 'metadata',
          memory_mode: null,
          title: 'x'.repeat(70_000),
          project: '/work/huge',
        },
        { role: 'user', content: 'huge crew header prompt', meta: { human: true } },
      ),
    )
    writeFileSync(
      path.join(roots.kirocrew!, '.hidden-crew.jsonl'),
      jsonl({ _type: 'metadata' }, { role: 'user', content: 'hidden crew' }),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'bad name.jsonl'),
      jsonl({ _type: 'metadata' }, { role: 'user', content: 'bad name crew' }),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-wrong-type.jsonl'),
      jsonl({ _type: 'other' }, { role: 'user', content: 'wrong type crew' }),
    )
    writeFileSync(
      path.join(roots.kirocrew!, 'crew-empty.jsonl'),
      jsonl({ _type: 'metadata', project: '/work/empty' }),
    )
    const kiroCrewHomeSessions = path.join(roots.kirocrewHome!, 'sessions')
    mkdirSync(kiroCrewHomeSessions, { recursive: true })
    writeFileSync(
      path.join(kiroCrewHomeSessions, 'crew-home.jsonl'),
      jsonl(
        {
          _type: 'metadata',
          executor: '',
          title: 'Home resolved crew',
          project: '/work/kiro-home',
          updated_at: '2026-12-22T09:00:00.000Z',
        },
        { role: 'user', content: 'home resolved prompt', meta: { human: true } },
        { role: 'assistant', content: 'home resolved answer' },
      ),
    )
    const qoderCnProject = path.join(roots.qoderCn!, 'proj-cn')
    mkdirSync(qoderCnProject, { recursive: true })
    writeFileSync(
      path.join(qoderCnProject, 'qoder-cn-sess-1.jsonl'),
      jsonl(
        {
          type: 'ai-title',
          aiTitle: 'Qoder CN custom title',
          sessionId: 'qoder-cn-sess-1',
          cwd: '/work/qoder-cn',
        },
        {
          type: 'user',
          message: { role: 'user', content: 'Investigate qoder cn widget' },
          timestamp: '2026-12-21T09:00:00.000Z',
        },
        {
          type: 'assistant',
          message: { role: 'assistant', content: [{ type: 'text', text: 'Qoder CN answer' }] },
          timestamp: '2026-12-21T09:00:01.000Z',
        },
      ),
    )

    writeFileSync(
      path.join(roots.claude!, 'project-session.jsonl'),
      jsonl(
        {
          type: 'user',
          sessionId: 'claude-sess-1',
          cwd: '/repo/gateway',
          timestamp: '2026-12-20T10:00:00.000Z',
          message: { role: 'user', content: 'Fix the login timeout bug in gateway' },
        },
        {
          type: 'assistant',
          sessionId: 'claude-sess-1',
          timestamp: '2026-12-20T10:01:00.000Z',
          message: {
            role: 'assistant',
            content: [
              { type: 'text', text: 'I found the timeout in the retry loop.' },
              {
                type: 'tool_use',
                name: 'Bash',
                input: { command: 'grep -n timeout src/retry.ts' },
              },
            ],
          },
        },
        {
          type: 'user',
          sessionId: 'claude-sess-1',
          timestamp: '2026-12-20T10:01:05.000Z',
          message: {
            role: 'user',
            content: [{ type: 'tool_result', content: 'src/retry.ts:42 timeout=30s' }],
          },
        },
        {
          type: 'assistant',
          sessionId: 'claude-sess-1',
          timestamp: '2026-12-20T10:02:00.000Z',
          message: { role: 'assistant', content: 'Fixed by raising the timeout to 60s.' },
        },
      ),
    )

    writeFileSync(
      path.join(roots.codex!, 'rollout-2026-12-21.jsonl'),
      jsonl(
        {
          timestamp: '2026-12-21T08:00:00.000Z',
          type: 'session_meta',
          payload: {
            id: 'codex-sess-1',
            cwd: '/work/billing',
            timestamp: '2026-12-21T08:00:00.000Z',
          },
        },
        {
          timestamp: '2026-12-21T08:00:01.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: 'Review the billing timeout logic' }],
          },
        },
        {
          timestamp: '2026-12-21T08:00:05.000Z',
          type: 'response_item',
          payload: { type: 'function_call', name: 'shell', arguments: '{"cmd":"rg timeout"}' },
        },
        {
          timestamp: '2026-12-21T08:00:06.000Z',
          type: 'response_item',
          payload: { type: 'function_call_output', output: 'billing/retry.ts:10 timeout' },
        },
        {
          timestamp: '2026-12-21T08:00:10.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text: 'The billing timeout is fine.' }],
          },
        },
        {
          timestamp: '2026-12-21T08:00:01.000Z',
          type: 'event_msg',
          payload: { type: 'user_message', message: 'Review the billing timeout logic' },
        },
      ),
    )

    writeFileSync(
      path.join(roots.pi!, 'session-pi.jsonl'),
      jsonl(
        { type: 'session', id: 'pi-sess-1', cwd: '/work/cache' },
        {
          type: 'message',
          timestamp: '2026-12-19T09:00:00.000Z',
          message: {
            role: 'user',
            content: [{ type: 'text', text: 'Tune the cache eviction policy' }],
          },
        },
        {
          type: 'message',
          timestamp: '2026-12-19T09:00:10.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Use an LRU cache eviction policy.' }],
          },
        },
      ),
    )

    writeFileSync(
      path.join(roots.gemini!, 'session-gemini-1.json'),
      JSON.stringify({
        sessionId: 'gemini-sess-1',
        cwd: '/work/search',
        lastUpdated: '2026-12-18T12:00:00.000Z',
        messages: [
          {
            type: 'user',
            content: 'Explain vector index rebuild',
            timestamp: '2026-12-18T11:59:00.000Z',
          },
          {
            type: 'gemini',
            content: 'Vector index rebuild happens in the background.',
            timestamp: '2026-12-18T12:00:00.000Z',
          },
        ],
      }),
    )

    writeFileSync(
      path.join(roots.claude!, 'long-session.jsonl'),
      jsonl(
        {
          type: 'user',
          sessionId: 'claude-long',
          timestamp: '2026-12-17T10:00:00.000Z',
          message: { role: 'user', content: 'padding message one '.repeat(40) },
        },
        {
          type: 'assistant',
          sessionId: 'claude-long',
          timestamp: '2026-12-17T10:01:00.000Z',
          message: { role: 'assistant', content: 'padding message two '.repeat(40) },
        },
        {
          type: 'assistant',
          sessionId: 'claude-long',
          timestamp: '2026-12-17T10:02:00.000Z',
          message: { role: 'assistant', content: 'padding message three '.repeat(40) },
        },
      ),
    )

    writeFileSync(
      path.join(roots.codex!, 'long-rollout.jsonl'),
      jsonl(
        { type: 'session_meta', payload: { id: 'codex-long' } },
        {
          timestamp: '2026-12-16T10:00:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text: `longword ${'y'.repeat(9000)}` }],
          },
        },
      ),
    )

    opencodeDb = path.join(root, 'opencode.db')
    const sqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    const db = new sqlite.DatabaseSync(opencodeDb)
    db.exec(`
      CREATE TABLE session_v2 (id TEXT, directory TEXT, title TEXT, time_updated INTEGER);
      CREATE TABLE session_message (session_id TEXT, type TEXT, seq INTEGER, data TEXT, time_created INTEGER);
      CREATE TABLE session (id TEXT, directory TEXT, title TEXT, time_updated INTEGER);
      CREATE TABLE message (id TEXT, session_id TEXT, data TEXT);
      CREATE TABLE part (id TEXT, message_id TEXT, data TEXT);
    `)
    db.prepare(
      'INSERT INTO session_v2 (id, directory, title, time_updated) VALUES (?, ?, ?, ?)',
    ).run(
      'oc-v2',
      '/work/opencode-v2',
      'OpenCode v2 session',
      Date.parse('2026-12-22T06:00:00.000Z'),
    )
    const insertV2 = db.prepare(
      'INSERT INTO session_message (session_id, type, seq, data, time_created) VALUES (?, ?, ?, ?, ?)',
    )
    insertV2.run(
      'oc-v2',
      'user',
      1,
      JSON.stringify({
        text: 'Investigate schema migration in OpenCode v2',
        time: { created: '2026-12-22T05:50:00.000Z' },
      }),
      Date.parse('2026-12-22T05:50:00.000Z'),
    )
    insertV2.run(
      'oc-v2',
      'assistant',
      2,
      JSON.stringify({
        model: { id: 'gpt-5' },
        content: [
          { type: 'text', text: 'Schema migration completed in the v2 store.' },
          {
            type: 'tool',
            name: 'bash',
            state: {
              input: { command: 'ls' },
              output: 'migration-report.txt',
              content: [{ type: 'text', text: 'extra v2 output' }],
            },
          },
          { type: 'text', text: 'hidden', synthetic: true },
        ],
        time: { created: '2026-12-22T05:51:00.000Z' },
      }),
      Date.parse('2026-12-22T05:51:00.000Z'),
    )

    db.prepare('INSERT INTO session (id, directory, title, time_updated) VALUES (?, ?, ?, ?)').run(
      'oc-v1',
      '/work/opencode-v1',
      'OpenCode v1 session',
      Date.parse('2026-12-21T05:00:00.000Z'),
    )
    const insertMessage = db.prepare('INSERT INTO message (id, session_id, data) VALUES (?, ?, ?)')
    insertMessage.run(
      'oc-m1',
      'oc-v1',
      JSON.stringify({
        id: 'oc-m1',
        role: 'user',
        time: { created: Date.parse('2026-12-21T04:50:00.000Z') },
      }),
    )
    insertMessage.run(
      'oc-m2',
      'oc-v1',
      JSON.stringify({
        id: 'oc-m2',
        role: 'assistant',
        modelID: 'claude-sonnet',
        time: { created: Date.parse('2026-12-21T04:51:00.000Z') },
      }),
    )
    const insertPart = db.prepare('INSERT INTO part (id, message_id, data) VALUES (?, ?, ?)')
    insertPart.run(
      'oc-p1',
      'oc-m1',
      JSON.stringify({ type: 'text', text: 'Legacy v1 prompt about widgets' }),
    )
    insertPart.run(
      'oc-p2',
      'oc-m2',
      JSON.stringify({ type: 'text', text: 'Legacy v1 answer uses widgets' }),
    )
    insertPart.run(
      'oc-p3',
      'oc-m2',
      JSON.stringify({
        type: 'tool',
        tool: 'read',
        state: { input: { path: 'widgets.ts' }, output: 'widget-count: 3' },
      }),
    )
    insertPart.run(
      'oc-p4',
      'oc-m2',
      JSON.stringify({ type: 'text', text: 'should be ignored', ignored: true }),
    )
    db.close()

    opencodeLegacyRoot = path.join(root, 'opencode-legacy')
    const legacyStorage = path.join(opencodeLegacyRoot, 'storage')
    mkdirSync(path.join(legacyStorage, 'session', 'proj'), { recursive: true })
    mkdirSync(path.join(legacyStorage, 'message', 'oc-legacy'), { recursive: true })
    mkdirSync(path.join(legacyStorage, 'part', 'legacy-m1'), { recursive: true })
    mkdirSync(path.join(legacyStorage, 'part', 'legacy-m2'), { recursive: true })
    writeFileSync(
      path.join(legacyStorage, 'session', 'proj', 'oc-legacy.json'),
      JSON.stringify({
        id: 'oc-legacy',
        title: 'OpenCode legacy storage',
        directory: '/work/legacy',
        time: {
          created: Date.parse('2026-12-20T05:00:00.000Z'),
          updated: Date.parse('2026-12-20T05:10:00.000Z'),
        },
      }),
    )
    writeFileSync(
      path.join(legacyStorage, 'message', 'oc-legacy', 'legacy-m1.json'),
      JSON.stringify({
        id: 'legacy-m1',
        role: 'user',
        time: { created: Date.parse('2026-12-20T05:01:00.000Z') },
      }),
    )
    writeFileSync(
      path.join(legacyStorage, 'message', 'oc-legacy', 'legacy-m2.json'),
      JSON.stringify({
        id: 'legacy-m2',
        role: 'assistant',
        modelID: 'gpt-5',
        time: { created: Date.parse('2026-12-20T05:02:00.000Z') },
      }),
    )
    writeFileSync(
      path.join(legacyStorage, 'part', 'legacy-m1', 'legacy-p1.json'),
      JSON.stringify({ type: 'text', text: 'Legacy JSON prompt mentions frobnicator' }),
    )
    writeFileSync(
      path.join(legacyStorage, 'part', 'legacy-m2', 'legacy-p2.json'),
      JSON.stringify({ type: 'text', text: 'Legacy JSON answer' }),
    )
    writeFileSync(
      path.join(legacyStorage, 'part', 'legacy-m2', 'legacy-p3.json'),
      JSON.stringify({
        type: 'tool',
        name: 'grep',
        state: { input: { pattern: 'frobnicator' }, output: 'src/frob.ts:12' },
      }),
    )

    const clineSessionDir = path.join(roots.cline!, 'cline-sess-1')
    mkdirSync(clineSessionDir, { recursive: true })
    writeFileSync(
      path.join(clineSessionDir, 'cline-sess-1.json'),
      JSON.stringify({
        session_id: 'cline-sess-1',
        started_at: '2026-12-21T09:00:00.000Z',
        cwd: '/work/cline',
        prompt: 'Cline fallback prompt',
        metadata: { title: 'Cline widget pipeline session' },
      }),
    )
    writeFileSync(
      path.join(clineSessionDir, 'cline-sess-1.messages.json'),
      JSON.stringify({
        messages: [
          {
            role: 'user',
            content: 'Fix the widget pipeline in Cline',
            ts: Date.parse('2026-12-21T09:00:00.000Z'),
          },
          {
            role: 'assistant',
            content: [
              { type: 'thinking', thinking: 'internal thought' },
              { type: 'text', text: 'I will inspect the widget pipeline.' },
              {
                type: 'tool_use',
                name: 'read_file',
                input: { path: 'widget.ts' },
              },
            ],
            ts: Date.parse('2026-12-21T09:01:00.000Z'),
            modelInfo: { id: 'claude-sonnet' },
          },
          {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                content: [{ type: 'text', text: 'widget.ts:1 const widget = 1' }],
              },
            ],
            ts: Date.parse('2026-12-21T09:01:05.000Z'),
          },
          {
            role: 'assistant',
            content: [{ type: 'text', text: 'The widget pipeline is fixed.' }],
            ts: Date.parse('2026-12-21T09:02:00.000Z'),
          },
        ],
      }),
    )
    writeFileSync(
      path.join(clineSessionDir, 'agent-2.messages.json'),
      JSON.stringify({
        messages: [
          {
            role: 'user',
            content: 'Investigate the subagent secret',
            ts: Date.parse('2026-12-21T09:03:00.000Z'),
          },
          {
            role: 'assistant',
            content: 'Subagent secret resolved',
            ts: Date.parse('2026-12-21T09:04:00.000Z'),
          },
        ],
      }),
    )
    mkdirSync(path.join(roots.cline!, 'broken-session'), { recursive: true })
    writeFileSync(
      path.join(roots.cline!, 'broken-session', 'broken-session.messages.json'),
      '{"messages":[',
    )

    const grokCwdDir = path.join(roots.grok!, 'encoded-work-grok')
    const grokSessionDir = path.join(grokCwdDir, 'grok-sess-1')
    mkdirSync(grokSessionDir, { recursive: true })
    writeFileSync(
      path.join(grokSessionDir, 'summary.json'),
      JSON.stringify({
        info: { id: 'grok-sess-1', cwd: '/work/grok' },
        created_at: '2026-12-22T08:00:00.000Z',
        generated_title: 'Grok widget session',
      }),
    )
    const grokLine = (update: Record<string, unknown>) => JSON.stringify({ params: { update } })
    writeFileSync(
      path.join(grokSessionDir, 'updates.jsonl'),
      [
        grokLine({
          sessionUpdate: 'user_message_chunk',
          content: 'Investigate ',
        }),
        grokLine({
          sessionUpdate: 'user_message_chunk',
          content: 'the grok widget',
        }),
        grokLine({
          sessionUpdate: 'user_message_chunk',
          content: 'synthetic hidden prompt',
          _meta: { synthetic: true },
        }),
        grokLine({
          sessionUpdate: 'agent_message_chunk',
          content: 'Checking ',
        }),
        grokLine({
          sessionUpdate: 'agent_message_chunk',
          content: 'the widget',
        }),
        grokLine({
          sessionUpdate: 'tool_call',
          toolCallId: 'call-1',
          title: 'read_file',
          rawInput: { path: 'grok.ts' },
        }),
        grokLine({
          sessionUpdate: 'tool_call_update',
          toolCallId: 'call-1',
          status: 'completed',
          content: [{ type: 'text', text: 'grok.ts:1 widget = 1' }],
        }),
        grokLine({
          sessionUpdate: 'agent_thought_chunk',
          content: 'internal grok thought',
        }),
        grokLine({
          sessionUpdate: 'agent_message_chunk',
          content: 'All good',
        }),
        grokLine({
          sessionUpdate: 'compaction_checkpoint',
          summary_preview: 'compaction summary secret',
        }),
        grokLine({
          sessionUpdate: 'agent_message_chunk',
          content: 'should be hidden',
          _meta: { hidden: true },
        }),
        grokLine({ sessionUpdate: 'turn_completed' }),
      ].join('\n'),
    )
    const grokSubDir = path.join(grokCwdDir, 'grok-sub-1')
    mkdirSync(grokSubDir, { recursive: true })
    writeFileSync(
      path.join(grokSubDir, 'summary.json'),
      JSON.stringify({
        info: { id: 'grok-sub-1', cwd: '/work/grok' },
        session_summary: 'Grok subagent task',
        parent_session_id: 'grok-sess-1',
        session_kind: 'subagent',
      }),
    )
    writeFileSync(
      path.join(grokSubDir, 'updates.jsonl'),
      [
        grokLine({
          sessionUpdate: 'user_message_chunk',
          content: 'Grok subagent secret task',
        }),
        grokLine({
          sessionUpdate: 'agent_message_chunk',
          content: 'Grok subagent done',
        }),
      ].join('\n'),
    )
    const grokBrokenDir = path.join(grokCwdDir, 'grok-broken')
    mkdirSync(grokBrokenDir, { recursive: true })
    writeFileSync(path.join(grokBrokenDir, 'updates.jsonl'), '{"params":{broken')

    const kimiSessionDir = path.join(roots.kimi!, 'work-kimi', 'kimi-sess-1')
    mkdirSync(path.join(kimiSessionDir, 'agents', 'main'), { recursive: true })
    writeFileSync(
      path.join(kimiSessionDir, 'state.json'),
      JSON.stringify({
        title: 'Kimi widget session',
        titleKind: 'custom',
        cwd: '/work/kimi',
        createdAt: 1791000000000,
      }),
    )
    writeFileSync(
      path.join(kimiSessionDir, 'agents', 'main', 'wire.jsonl'),
      jsonl(
        {
          type: 'turn.prompt',
          time: 1791000001000,
          origin: { kind: 'user' },
          input: [{ type: 'text', text: 'Investigate the kimi widget' }],
        },
        {
          type: 'turn.prompt',
          time: 1791000001010,
          origin: { kind: 'skill', name: 'hidden-skill' },
          input: [{ type: 'text', text: 'skill activation hidden' }],
        },
        {
          type: 'context.append_loop_event',
          time: 1791000002000,
          event: { type: 'content.part', part: { type: 'think', think: 'internal kimi thought' } },
        },
        {
          type: 'context.append_loop_event',
          time: 1791000003000,
          event: {
            type: 'tool.call',
            toolCallId: 'call-1',
            name: 'read_file',
            args: '{"path":"kimi.ts"}',
          },
        },
        {
          type: 'context.append_loop_event',
          time: 1791000004000,
          event: {
            type: 'tool.result',
            toolCallId: 'call-1',
            result: { output: 'kimi.ts:1 widget = 1' },
          },
        },
        {
          type: 'context.append_loop_event',
          time: 1791000005000,
          event: { type: 'content.part', part: { type: 'text', text: 'Checking the kimi widget' } },
        },
        {
          type: 'context.append_loop_event',
          time: 1791000006000,
          event: { type: 'content.part', part: { type: 'text', text: 'All good' } },
        },
        {
          type: 'context.append_message',
          time: 1791000007000,
          message: { role: 'user', content: [{ type: 'text', text: 'loop echo duplicate' }] },
        },
      ).replace(/\n/g, '\n'),
    )
    const kimiSubDir = path.join(kimiSessionDir, 'agents', 'agent-1')
    mkdirSync(kimiSubDir, { recursive: true })
    writeFileSync(
      path.join(kimiSubDir, 'wire.jsonl'),
      jsonl(
        {
          type: 'turn.prompt',
          time: 1791000010000,
          origin: { kind: 'system_trigger', name: 'subagent' },
          input: [{ type: 'text', text: 'Kimi subagent secret task' }],
        },
        {
          type: 'context.append_loop_event',
          time: 1791000011000,
          event: { type: 'content.part', part: { type: 'text', text: 'Kimi subagent done' } },
        },
      ),
    )
    const kimiLegacyDir = path.join(roots.kimi!, 'old-kimi', 'kimi-sess-old')
    mkdirSync(path.join(kimiLegacyDir, 'agents', 'main'), { recursive: true })
    writeFileSync(
      path.join(kimiLegacyDir, 'state.json'),
      JSON.stringify({ title: 'Kimi legacy session', createdAt: 1700000000000 }),
    )
    writeFileSync(
      path.join(kimiLegacyDir, 'agents', 'main', 'wire.jsonl'),
      jsonl(
        {
          type: 'context.append_message',
          message: {
            role: 'user',
            content: [{ type: 'text', text: 'Legacy kimi prompt' }],
          },
        },
        {
          type: 'context.append_message',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Legacy kimi answer' }],
            toolCalls: [
              { id: 'old-call-1', function: { name: 'search_files', arguments: '{"q":"widget"}' } },
            ],
          },
        },
        {
          type: 'context.append_message',
          message: {
            role: 'tool',
            toolCallId: 'old-call-1',
            content: [{ type: 'text', text: 'legacy tool output' }],
          },
        },
      ),
    )
    writeFileSync(
      path.join(root, 'kimi-home', 'session_index.jsonl'),
      jsonl({
        sessionId: 'kimi-sess-old',
        sessionDir: 'old-kimi/kimi-sess-old',
        workDir: '/work/kimi-indexed',
      }),
    )
    const kimiForkDir = path.join(roots.kimi!, 'work-kimi', 'kimi-sess-fork')
    mkdirSync(path.join(kimiForkDir, 'agents', 'main'), { recursive: true })
    writeFileSync(
      path.join(kimiForkDir, 'state.json'),
      JSON.stringify({
        title: 'Kimi forked session',
        forkedFrom: 'kimi-sess-1',
        createdAt: 1792000005000,
      }),
    )
    writeFileSync(
      path.join(kimiForkDir, 'agents', 'main', 'wire.jsonl'),
      jsonl(
        {
          type: 'turn.prompt',
          time: 1792000001000,
          origin: { kind: 'user' },
          input: [{ type: 'text', text: 'source copied prompt' }],
        },
        { type: 'forked', agentId: 'main', time: 1792000005000 },
        {
          type: 'turn.prompt',
          time: 1792000006000,
          origin: { kind: 'user' },
          input: [{ type: 'text', text: 'fork own prompt' }],
        },
        {
          type: 'context.append_loop_event',
          time: 1792000007000,
          event: { type: 'content.part', part: { type: 'text', text: 'Fork answer' } },
        },
      ),
    )
    const kimiBrokenDir = path.join(roots.kimi!, 'work-kimi', 'kimi-broken')
    mkdirSync(path.join(kimiBrokenDir, 'agents', 'main'), { recursive: true })
    writeFileSync(path.join(kimiBrokenDir, 'agents', 'main', 'wire.jsonl'), '{"type":')
    const wbMainDir = path.join(roots.workbuddy!, 'proj-wb')
    mkdirSync(wbMainDir, { recursive: true })
    writeFileSync(
      path.join(wbMainDir, 'wb-sess-1.meta.json'),
      JSON.stringify({ cwd: '/work/workbuddy-meta' }),
    )
    writeFileSync(
      path.join(wbMainDir, 'wb-sess-1.jsonl'),
      jsonl(
        {
          type: 'custom-title',
          sessionId: 'wb-sess-1',
          customTitle: 'WorkBuddy widget session',
          timestamp: 1793000000000,
        },
        { type: 'ai-title', aiTitle: 'WorkBuddy AI fallback title', timestamp: 1793000000100 },
        {
          type: 'message',
          role: 'user',
          timestamp: 1793000001000,
          providerData: { model: 'wb-model' },
          content: [
            { type: 'input_text', text: '<system-reminder>wb system noise</system-reminder>' },
            {
              type: 'input_text',
              text: '<user_query>Investigate the workbuddy widget</user_query>',
            },
          ],
        },
        {
          type: 'message',
          role: 'assistant',
          timestamp: 1793000002000,
          content: [{ type: 'output_text', text: 'Checking the workbuddy' }],
        },
        {
          type: 'reasoning',
          timestamp: 1793000002500,
          content: 'internal workbuddy reasoning',
        },
        {
          type: 'function_call',
          name: 'read_file',
          callId: 'call-wb-1',
          arguments: '{"path":"workbuddy.ts"}',
          timestamp: 1793000003000,
        },
        {
          type: 'function_call_result',
          callId: 'call-wb-1',
          output: { text: 'workbuddy.ts:1 widget = 1' },
          timestamp: 1793000004000,
        },
        {
          type: 'message',
          role: 'assistant',
          timestamp: 1793000005000,
          content: 'All good',
        },
      ),
    )
    const wbSubDir = path.join(wbMainDir, 'wb-sess-1', 'subagents')
    mkdirSync(wbSubDir, { recursive: true })
    writeFileSync(
      path.join(wbSubDir, 'agent-wb.jsonl'),
      jsonl(
        {
          type: 'message',
          role: 'user',
          timestamp: 1793000010000,
          content: 'WorkBuddy subagent secret task',
        },
        {
          type: 'message',
          role: 'assistant',
          timestamp: 1793000011000,
          content: [{ type: 'output_text', text: 'WorkBuddy subagent done' }],
        },
      ),
    )
    const wbAiDir = path.join(roots.workbuddyAi!, 'proj-ai')
    mkdirSync(wbAiDir, { recursive: true })
    writeFileSync(
      path.join(wbAiDir, 'cb-sess-1.jsonl'),
      jsonl(
        {
          type: 'message',
          role: 'user',
          sessionId: 'cb-sess-1',
          cwd: '/work/codebuddy',
          timestamp: 1793000020000,
          content: [{ type: 'input_text', text: '@scene:workspace' }],
        },
        {
          type: 'ai-title',
          aiTitle: 'CodeBuddy AI session title',
          timestamp: 1793000021000,
        },
        {
          type: 'message',
          role: 'user',
          timestamp: 1793000022000,
          content: 'Check the codebuddy widget',
        },
        {
          type: 'message',
          role: 'assistant',
          timestamp: 1793000023000,
          content: [{ type: 'output_text', text: 'CodeBuddy answer' }],
        },
      ),
    )
    writeFileSync(path.join(roots.workbuddy!, 'wb-broken.jsonl'), '{"type":"message"')
    const cursorDbDir = path.join(
      roots.cursor!,
      createHash('md5').update('/work/cursor-widget').digest('hex'),
      'cursor-chat-1',
    )
    mkdirSync(cursorDbDir, { recursive: true })
    const cursorVarint = (value: number): Buffer => {
      const out: number[] = []
      let v = BigInt(value)
      do {
        let byte = Number(v & 0x7fn)
        v >>= 7n
        if (v > 0n) byte |= 0x80
        out.push(byte)
      } while (v > 0n)
      return Buffer.from(out)
    }
    const cursorPbBytes = (field: number, payload: Buffer): Buffer =>
      Buffer.concat([cursorVarint((field << 3) | 2), cursorVarint(payload.length), payload])
    const cursorPbVarint = (field: number, value: number): Buffer =>
      Buffer.concat([cursorVarint(field << 3), cursorVarint(value)])
    const cursorBlobs = new Map<string, Buffer>()
    const cursorPutJson = (value: unknown): Buffer => {
      const data = Buffer.from(JSON.stringify(value), 'utf8')
      const hex = createHash('sha256').update(data).digest('hex')
      cursorBlobs.set(hex, data)
      return Buffer.from(hex, 'hex')
    }
    const cursorUserOld = cursorPutJson({
      role: 'user',
      content: '<system_reminder>skip me</system_reminder>Archived cursor prompt about widgets',
    })
    const cursorArchiveBlob = cursorPbBytes(1, cursorUserOld)
    const cursorArchiveData = cursorArchiveBlob
    const cursorArchiveHex = createHash('sha256').update(cursorArchiveData).digest('hex')
    cursorBlobs.set(cursorArchiveHex, cursorArchiveData)
    const cursorUserNew = cursorPutJson({
      role: 'user',
      content:
        '<user_info>hidden cursor context</user_info><user_query>Investigate the cursor widget</user_query>',
    })
    const cursorAssistant = cursorPutJson({
      role: 'assistant',
      content: [
        { type: 'reasoning', text: 'secret cursor reasoning' },
        { type: 'text', text: 'Checking the cursor widget' },
        { type: 'tool-call', toolName: 'read_file', input: { path: 'cursor.ts' } },
        {
          type: 'tool-result',
          toolName: 'read_file',
          result: { text: 'cursor.ts:1 widget = 1' },
        },
        { type: 'text', text: 'Cursor all good' },
      ],
    })
    const cursorContextOnly = cursorPutJson({
      role: 'user',
      content: [{ type: 'text', text: '<user_info>only cursor context</user_info>' }],
    })
    const cursorSystem = cursorPutJson({ role: 'system', content: 'cursor system noise' })
    const cursorRootState = Buffer.concat([
      cursorPbBytes(13, Buffer.from(cursorArchiveHex, 'hex')),
      cursorPbBytes(1, cursorUserNew),
      cursorPbBytes(1, cursorAssistant),
      cursorPbBytes(1, cursorContextOnly),
      cursorPbBytes(1, cursorSystem),
      cursorPbVarint(26, 1793001000000),
    ])
    const cursorRootData = Buffer.from(cursorRootState)
    const cursorRootHex = createHash('sha256').update(cursorRootData).digest('hex')
    cursorBlobs.set(cursorRootHex, cursorRootData)
    const cursorDbPath = path.join(cursorDbDir, 'store.db')
    const cursorSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): { run(...params: unknown[]): unknown }
        close(): void
      }
    }
    const cursorDb = new cursorSqlite.DatabaseSync(cursorDbPath)
    cursorDb.exec(
      'CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT); CREATE TABLE blobs (id TEXT PRIMARY KEY, data BLOB);',
    )
    const cursorMetaJson = JSON.stringify({
      latestRootBlobId: cursorRootHex,
      name: 'Cursor fallback title',
      createdAt: 1793000000000,
    })
    cursorDb
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?)')
      .run('0', Buffer.from(cursorMetaJson, 'utf8').toString('hex'))
    const insertBlob = cursorDb.prepare('INSERT INTO blobs (id, data) VALUES (?, ?)')
    for (const [id, data] of cursorBlobs) insertBlob.run(id, data)
    cursorDb.close()
    writeFileSync(
      path.join(cursorDbDir, 'meta.json'),
      JSON.stringify({
        title: 'Cursor widget session',
        cwd: '/work/cursor-widget',
        updatedAtMs: 1793001000000,
      }),
    )
    const cursorBrokenDir = path.join(roots.cursor!, 'no-md5-folder', 'cursor-broken')
    mkdirSync(cursorBrokenDir, { recursive: true })
    writeFileSync(path.join(cursorBrokenDir, 'store.db'), 'not a cursor database')
    const cursorEditorDb = path.join(root, 'cursor-state.vscdb')
    const cursorProjectsRoot = path.join(root, 'cursor-projects')
    const grokDesktopRoot = path.join(root, 'grok-home', 'agent-host-daemon', 'sessions')
    const grokDesktopDir = path.join(grokDesktopRoot, 'grok-desktop-1')
    mkdirSync(grokDesktopDir, { recursive: true })
    writeFileSync(
      path.join(grokDesktopDir, 'meta.json'),
      JSON.stringify({
        schemaVersion: 1,
        sessionId: 'grok-desktop-1',
        origin: 'host-native',
        createdAtMs: 1796501000000,
        updatedAtMs: 1796502000000,
        title: 'Grok desktop native chat',
        workspacePaths: ['/work/grok-desktop'],
      }),
    )
    {
      const desktopSqlite = createRequire(import.meta.url)('node:sqlite') as {
        DatabaseSync: new (dbPath: string) => {
          exec(sql: string): void
          prepare(sql: string): { run(...params: unknown[]): unknown }
          close(): void
        }
      }
      const desktopDb = new desktopSqlite.DatabaseSync(path.join(grokDesktopDir, 'session.sqlite'))
      desktopDb.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value BLOB);')
      const putEntry = desktopDb.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
      const addPrompt = (seq: string, entry: unknown): void => {
        const blob = Buffer.from(JSON.stringify(entry), 'utf8')
        const hash = createHash('sha256').update(blob).digest()
        putEntry.run(`agentKv:blob:${hash.toString('hex')}`, blob)
        putEntry.run(`agentHost:prompt:${seq}`, hash)
      }
      addPrompt('0001', {
        role: 'user',
        content:
          '<timestamp>Sunday, Dec 6, 2026, 1:11 PM (UTC+11)</timestamp><user_query>Inspect grok desktop session</user_query>',
      })
      addPrompt('0002', {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Checking desktop store' },
          {
            type: 'tool-call',
            toolName: 'read_file',
            args: { path: 'desktop.ts' },
          },
          { type: 'reasoning', text: 'hidden desktop reasoning' },
          { type: 'text', text: 'Desktop answer' },
        ],
      })
      addPrompt('0003', {
        role: 'tool',
        content: [
          {
            type: 'tool-result',
            toolName: 'read_file',
            result: [{ type: 'text', text: 'desktop.ts:1 widget = 1' }],
          },
        ],
      })
      addPrompt('0004', {
        role: 'user',
        content: '<user_info>hidden desktop context</user_info>',
      })
      addPrompt('0005', { role: 'user', content: 'Plain desktop follow-up' })
      desktopDb.close()
    }
    for (const [badId, badMeta] of [
      [
        'grok-desktop-wrong-schema',
        {
          schemaVersion: 2,
          sessionId: 'grok-desktop-wrong-schema',
          origin: 'host-native',
        },
      ],
      [
        'grok-desktop-imported',
        {
          schemaVersion: 1,
          sessionId: 'grok-desktop-imported',
          origin: 'cursor-import',
        },
      ],
      [
        'grok-desktop-mismatch',
        {
          schemaVersion: 1,
          sessionId: 'someone-else',
          origin: 'host-native',
        },
      ],
    ] as Array<[string, Record<string, unknown>]>) {
      const badDir = path.join(grokDesktopRoot, badId)
      mkdirSync(badDir, { recursive: true })
      writeFileSync(path.join(badDir, 'meta.json'), JSON.stringify(badMeta))
      writeFileSync(path.join(badDir, 'session.sqlite'), 'x')
    }
    const staleLooseDir = path.join(cursorProjectsRoot, 'proj-a', 'agent-transcripts')
    mkdirSync(staleLooseDir, { recursive: true })
    writeFileSync(
      path.join(staleLooseDir, 'grok-desktop-1.jsonl'),
      jsonl(
        {
          role: 'user',
          message: { content: '<user_query>Stale desktop cursor copy</user_query>' },
        },
        {
          role: 'assistant',
          message: { content: [{ type: 'text', text: 'Stale desktop answer' }] },
        },
      ),
    )
    {
      const editorSqlite = createRequire(import.meta.url)('node:sqlite') as {
        DatabaseSync: new (dbPath: string) => {
          exec(sql: string): void
          prepare(sql: string): { run(...params: unknown[]): unknown }
          close(): void
        }
      }
      const editorDbConn = new editorSqlite.DatabaseSync(cursorEditorDb)
      editorDbConn.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value BLOB);')
      const putKv = editorDbConn.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
      putKv.run(
        'composerData:editor-chat-1',
        JSON.stringify({
          composerId: 'editor-chat-1',
          name: 'Cursor editor chat',
          createdAt: 1793002000000,
          lastUpdatedAt: 1793002005000,
          fullConversationHeadersOnly: [
            { bubbleId: 'b1' },
            { bubbleId: 'b2' },
            { bubbleId: 'b3' },
            { bubbleId: 'missing-bubble' },
          ],
          workspaceIdentifier: { uri: { fsPath: '/work/cursor-editor' } },
        }),
      )
      putKv.run(
        'bubbleId:editor-chat-1:b1',
        JSON.stringify({
          type: 1,
          text: '<user_info>editor hidden</user_info><user_query>Inspect editor bubble</user_query>',
          createdAt: '2026-12-22T09:00:00.000Z',
        }),
      )
      putKv.run(
        'bubbleId:editor-chat-1:b2',
        JSON.stringify({
          type: 2,
          text: 'Editor assistant reply',
          createdAt: '2026-12-22T09:01:00.000Z',
        }),
      )
      putKv.run(
        'bubbleId:editor-chat-1:b3',
        JSON.stringify({ type: 2, text: '   ', createdAt: '2026-12-22T09:02:00.000Z' }),
      )
      putKv.run(
        'composerData:editor-chat-2',
        JSON.stringify({
          composerId: 'editor-chat-2',
          name: 'Cursor editor wins',
          createdAt: 1793002100000,
          lastUpdatedAt: 1793002105000,
          fullConversationHeadersOnly: [{ bubbleId: 'c1' }, { bubbleId: 'c2' }],
          workspaceIdentifier: { uri: { fsPath: '/work/cursor-merge' } },
        }),
      )
      putKv.run(
        'bubbleId:editor-chat-2:c1',
        JSON.stringify({
          type: 1,
          text: 'Editor DB question',
          createdAt: '2026-12-22T09:10:00.000Z',
        }),
      )
      putKv.run(
        'bubbleId:editor-chat-2:c2',
        JSON.stringify({
          type: 2,
          text: 'Editor DB answer',
          createdAt: '2026-12-22T09:11:00.000Z',
        }),
      )
      putKv.run(
        'composerData:editor-empty',
        JSON.stringify({
          composerId: 'editor-empty',
          name: 'Empty editor chat',
          createdAt: 1793002200000,
          lastUpdatedAt: 1793002205000,
          fullConversationHeadersOnly: [],
        }),
      )
      editorDbConn.close()

      const looseDir1 = path.join(cursorProjectsRoot, 'proj-a', 'agent-transcripts')
      mkdirSync(looseDir1, { recursive: true })
      writeFileSync(
        path.join(looseDir1, 'loose-chat-1.jsonl'),
        jsonl(
          {
            role: 'user',
            message: {
              content: [
                { type: 'text', text: '<user_query>Inspect loose transcript</user_query>' },
                { type: 'reasoning', text: 'loose hidden reasoning' },
              ],
            },
          },
          {
            role: 'assistant',
            message: { content: [{ type: 'text', text: 'Loose assistant reply' }] },
          },
          {
            role: 'user',
            message: { content: '<system_reminder>loose context only</system_reminder>' },
          },
        ),
      )
      const looseDir2 = path.join(looseDir1, 'loose-chat-2')
      mkdirSync(looseDir2, { recursive: true })
      writeFileSync(
        path.join(looseDir2, 'loose-chat-2.jsonl'),
        jsonl(
          { role: 'user', message: { content: 'Nested loose question' } },
          { role: 'assistant', message: { content: 'Nested loose answer' } },
        ),
      )
      writeFileSync(
        path.join(looseDir1, 'editor-chat-2.jsonl'),
        jsonl(
          { role: 'user', message: { content: 'Stale loose question' } },
          { role: 'assistant', message: { content: 'Stale loose answer' } },
        ),
      )
      writeFileSync(path.join(looseDir1, 'loose-broken.jsonl'), '{not json')
    }
    {
      const hermesSchema = `
        CREATE TABLE sessions (
          id TEXT PRIMARY KEY, source TEXT, model TEXT, started_at REAL, ended_at REAL,
          last_activity_at REAL, title TEXT, cwd TEXT, input_tokens INTEGER DEFAULT 0,
          output_tokens INTEGER DEFAULT 0, cache_read_tokens INTEGER DEFAULT 0,
          cache_write_tokens INTEGER DEFAULT 0, reasoning_tokens INTEGER DEFAULT 0,
          api_call_count INTEGER DEFAULT 0
        );
        CREATE TABLE messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, role TEXT, content TEXT,
          tool_call_id TEXT, tool_calls TEXT, tool_name TEXT, timestamp REAL,
          reasoning TEXT, reasoning_content TEXT, active INTEGER DEFAULT 1,
          compacted INTEGER DEFAULT 0, display_kind TEXT, display_metadata TEXT
        );
        CREATE TABLE session_model_usage (
          session_id TEXT, model TEXT, billing_provider TEXT, task TEXT DEFAULT '',
          input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER,
          cache_write_tokens INTEGER, reasoning_tokens INTEGER, api_call_count INTEGER,
          last_seen REAL
        );
      `
      const createHermesDb = (dbFile: string) => {
        mkdirSync(path.dirname(dbFile), { recursive: true })
        const db = new almaSqlite.DatabaseSync(dbFile)
        db.exec(hermesSchema)
        return db
      }
      const mainHermesDb = createHermesDb(path.join(roots.hermesHome!, 'state.db'))
      const addHermesMessage = (db: typeof mainHermesDb) =>
        db.prepare(
          `INSERT INTO messages (session_id, role, content, tool_call_id, tool_calls, tool_name, timestamp, reasoning, active, compacted, display_kind, display_metadata)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
      const addHermesSession = (db: typeof mainHermesDb) =>
        db.prepare(
          `INSERT INTO sessions (id, source, model, started_at, ended_at, last_activity_at, title, cwd, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens, api_call_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
      const hrSession = addHermesSession(mainHermesDb)
      const hrMsg = addHermesMessage(mainHermesDb)
      const hrUsage = mainHermesDb.prepare(
        `INSERT INTO session_model_usage (session_id, model, billing_provider, task, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens, api_call_count, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      hrSession.run(
        'hr-main',
        'cli',
        'gpt-5.5',
        hermesBase,
        hermesBase + 12,
        hermesBase + 12,
        'Hermes named task',
        '/work/hermes',
        90,
        30,
        40,
        10,
        5,
        2,
      )
      hrUsage.run('hr-main', 'actual-model', 'router', '', 100, 50, 25, 15, 8, 3, hermesBase + 120)
      hrMsg.run(
        'hr-main',
        'user',
        '[System: the session resumed]',
        null,
        null,
        null,
        hermesBase + 1,
        null,
        1,
        0,
        'hidden',
        null,
      )
      hrMsg.run(
        'hr-main',
        'user',
        `${hermesJsonPrefix}[{"type":"text","text":"How do I like Go tests run?"},{"type":"image_url","image_url":{"url":"data:image/png;base64,AAAA"}}]`,
        null,
        null,
        null,
        hermesBase + 2,
        null,
        0,
        1,
        null,
        null,
      )
      hrMsg.run(
        'hr-main',
        'assistant',
        null,
        null,
        JSON.stringify([
          {
            id: 'call_1',
            type: 'function',
            function: { name: 'read_file', arguments: '{"path": "Makefile"}' },
          },
        ]),
        null,
        hermesBase + 3,
        'Check the Makefile first.',
        0,
        1,
        null,
        null,
      )
      hrMsg.run(
        'hr-main',
        'tool',
        'test:\n\tgo test -race ./...',
        'call_1',
        null,
        'read_file',
        hermesBase + 4,
        null,
        0,
        1,
        null,
        null,
      )
      hrMsg.run(
        'hr-main',
        'assistant',
        'You run them with -race.',
        null,
        null,
        null,
        hermesBase + 5,
        null,
        0,
        1,
        null,
        null,
      )
      hrMsg.run(
        'hr-main',
        'user',
        'Remember the plan',
        null,
        null,
        null,
        hermesBase + 6,
        null,
        1,
        0,
        null,
        '{"model_only":true}',
      )
      const hrSummary = `${hermesCurrentSummary}\nThe user asked how they like Go tests run.\n${hermesHandoffEnd}`
      hrMsg.run(
        'hr-main',
        'user',
        `${hrSummary}\n\nAlways add -count=1 too.`,
        null,
        null,
        null,
        hermesBase + 7,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-main',
        'assistant',
        'Noted: -race and -count=1.',
        null,
        null,
        null,
        hermesBase + 8,
        null,
        1,
        0,
        null,
        null,
      )
      hrSession.run(
        'hr-dedupe',
        'cli',
        'gpt-5.5',
        hermesBase - 100,
        null,
        null,
        '',
        '',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      hrMsg.run(
        'hr-dedupe',
        'user',
        'dedupe original prompt',
        null,
        null,
        null,
        hermesBase + 20,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-dedupe',
        'assistant',
        'dedupe answer',
        null,
        null,
        null,
        hermesBase + 21,
        null,
        0,
        1,
        null,
        null,
      )
      hrMsg.run(
        'hr-dedupe',
        'user',
        'dedupe later prompt',
        null,
        null,
        null,
        hermesBase + 22,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-dedupe',
        'assistant',
        'dedupe answer',
        null,
        null,
        null,
        hermesBase + 21,
        null,
        1,
        0,
        null,
        null,
      )
      hrSession.run(
        'hr-edge',
        'cli',
        'gpt-5.5',
        hermesBase + 30,
        null,
        null,
        'Hermes edge task',
        '/work/edge',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      hrMsg.run(
        'hr-edge',
        'user',
        `${hermesJsonPrefix}not-json`,
        null,
        null,
        null,
        hermesBase + 31,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-edge',
        'assistant',
        `${hermesJsonPrefix}[{"type":"text","text":"edge answer"},{"type":"image_url","image_url":{"url":"x"}}]`,
        null,
        null,
        null,
        hermesBase + 32,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-edge',
        'tool',
        `${hermesJsonPrefix}[{"type":"text","text":"encoded tool output"}]`,
        'call_edge',
        null,
        'bash',
        hermesBase + 33,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-edge',
        'assistant',
        null,
        null,
        JSON.stringify([
          { function: { name: 'write_file', arguments: { path: 'edge.ts', content: 'x' } } },
        ]),
        null,
        hermesBase + 34,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'hr-edge',
        'user',
        'merged prior question\n\n[END OF PRIOR CONTEXT — COMPACTION SUMMARY BELOW]\n\n[CONTEXT SUMMARY]: old summary',
        null,
        null,
        null,
        hermesBase + 35,
        null,
        1,
        0,
        null,
        null,
      )
      hrSession.run(
        'shared-id',
        'cli',
        'gpt-5.5',
        hermesBase - 500,
        null,
        hermesBase - 490,
        'Root shared id',
        '/work/root-shared',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      hrMsg.run(
        'shared-id',
        'user',
        'hermes shared prompt root',
        null,
        null,
        null,
        hermesBase - 499,
        null,
        1,
        0,
        null,
        null,
      )
      hrMsg.run(
        'shared-id',
        'assistant',
        'root shared answer',
        null,
        null,
        null,
        hermesBase - 498,
        null,
        1,
        0,
        null,
        null,
      )
      hrSession.run(
        Buffer.from('shared-id'),
        'cli',
        'gpt-5.5',
        hermesBase - 480,
        null,
        null,
        'Stray blob title',
        '/work/stray',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      mainHermesDb.close()

      const workHermesDb = createHermesDb(
        path.join(roots.hermesHome!, 'profiles', 'work', 'state.db'),
      )
      const workSession = addHermesSession(workHermesDb)
      const workMsg = addHermesMessage(workHermesDb)
      workSession.run(
        'work-main',
        'cli',
        'gpt-5.5',
        hermesBase + 300,
        null,
        hermesBase + 300,
        'Work profile session',
        '/work/profile',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      workMsg.run(
        'work-main',
        'user',
        'work profile question',
        null,
        null,
        null,
        hermesBase + 301,
        null,
        1,
        0,
        null,
        null,
      )
      workMsg.run(
        'work-main',
        'assistant',
        'work profile answer',
        null,
        null,
        null,
        hermesBase + 302,
        null,
        1,
        0,
        null,
        null,
      )
      workSession.run(
        'shared-id',
        'cli',
        'gpt-5.5',
        hermesBase + 400,
        null,
        hermesBase + 400,
        'Profile shared id',
        '/work/profile-shared',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      workMsg.run(
        'shared-id',
        'user',
        'hermes shared prompt profile',
        null,
        null,
        null,
        hermesBase + 401,
        null,
        1,
        0,
        null,
        null,
      )
      workMsg.run(
        'shared-id',
        'assistant',
        'profile shared answer',
        null,
        null,
        null,
        hermesBase + 402,
        null,
        1,
        0,
        null,
        null,
      )
      workHermesDb.close()

      const oldHermesDir = path.join(roots.hermesHome!, 'profiles', 'old')
      mkdirSync(oldHermesDir, { recursive: true })
      const oldHermesDb = new almaSqlite.DatabaseSync(path.join(oldHermesDir, 'state.db'))
      oldHermesDb.exec(`
        CREATE TABLE sessions (id TEXT, title TEXT, cwd TEXT, started_at REAL, ended_at REAL, last_activity_at REAL);
        INSERT INTO sessions VALUES ('old-session', NULL, NULL, NULL, NULL, NULL);
        CREATE TABLE messages (session_id TEXT, role TEXT, content TEXT, tool_calls TEXT, timestamp REAL);
        INSERT INTO messages VALUES ('old-session', 'user', 'old schema question', '[]', NULL);
        INSERT INTO messages VALUES ('old-session', 'assistant', 'old schema answer', '[]', NULL);
      `)
      oldHermesDb.close()

      const localHermesDb = createHermesDb(
        path.join(roots.hermesLocalAppData!, 'hermes', 'state.db'),
      )
      const localSession = addHermesSession(localHermesDb)
      const localMsg = addHermesMessage(localHermesDb)
      localSession.run(
        'local-session',
        'cli',
        'gpt-5.5',
        hermesBase + 600,
        null,
        hermesBase + 600,
        'Hermes LocalAppData session',
        '/work/local',
        0,
        0,
        0,
        0,
        0,
        0,
      )
      localMsg.run(
        'local-session',
        'user',
        'hermes localappdata prompt',
        null,
        null,
        null,
        hermesBase + 601,
        null,
        1,
        0,
        null,
        null,
      )
      localMsg.run(
        'local-session',
        'assistant',
        'hermes localappdata answer',
        null,
        null,
        null,
        hermesBase + 602,
        null,
        1,
        0,
        null,
        null,
      )
      localHermesDb.close()

      mkdirSync(path.join(root, 'hermes-bad'), { recursive: true })
      const badHermesDb = new almaSqlite.DatabaseSync(path.join(root, 'hermes-bad', 'state.db'))
      badHermesDb.exec('CREATE TABLE unrelated_hermes (x TEXT);')
      badHermesDb.close()

      const agyUri = process.platform === 'win32' ? 'file:///c%3A/work/agy' : 'file:///work/agy'
      const agUri = process.platform === 'win32' ? 'file:///C:/work/site' : 'file:///work/site'
      const agyBase = Date.parse('2026-10-25T09:46:59Z')
      const agyLog = (id: string): string =>
        path.join(roots.agy!, 'brain', id, '.system_generated', 'logs', 'transcript_full.jsonl')
      const writeAgyLines = (file: string, lines: unknown[]): void => {
        mkdirSync(path.dirname(file), { recursive: true })
        writeFileSync(
          file,
          lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n') +
            '\n',
        )
      }
      const createAgySummaryDb = (
        dbPath: string,
        rows: Array<{
          id: string
          title: string
          preview: string
          uris: string[]
          last: string
          parent?: string
        }>,
        oldSchema = false,
      ): void => {
        mkdirSync(path.dirname(dbPath), { recursive: true })
        const db = new almaSqlite.DatabaseSync(dbPath)
        db.exec(
          oldSchema
            ? `CREATE TABLE conversation_summaries (
                conversation_id TEXT PRIMARY KEY,
                title TEXT,
                workspace_uris TEXT,
                last_modified_time TEXT
              );`
            : `CREATE TABLE conversation_summaries (
                conversation_id TEXT PRIMARY KEY,
                title TEXT,
                preview TEXT,
                workspace_uris TEXT,
                last_modified_time TEXT,
                parent_conversation_id TEXT
              );`,
        )
        const insert = oldSchema
          ? db.prepare(
              'INSERT INTO conversation_summaries (conversation_id, title, workspace_uris, last_modified_time) VALUES (?, ?, ?, ?)',
            )
          : db.prepare(
              'INSERT INTO conversation_summaries (conversation_id, title, preview, workspace_uris, last_modified_time, parent_conversation_id) VALUES (?, ?, ?, ?, ?, ?)',
            )
        for (const row of rows) {
          if (oldSchema) insert.run(row.id, row.title, JSON.stringify(row.uris), row.last)
          else
            insert.run(
              row.id,
              row.title,
              row.preview,
              JSON.stringify(row.uris),
              row.last,
              row.parent ?? '',
            )
        }
        db.close()
      }

      writeAgyLines(agyLog('agy-main'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: new Date(agyBase).toISOString(),
          content:
            '<USER_REQUEST>\nread agy.txt\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored metadata</ADDITIONAL_METADATA>',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: new Date(agyBase + 1000).toISOString(),
          thinking: 'private thinking',
          content: 'I will read it.',
          tool_calls: [{ name: 'read_file', args: { Path: '/work/agy/a.txt' } }],
        },
        {
          step_index: 2,
          source: 'MODEL',
          type: 'GENERIC',
          created_at: new Date(agyBase + 2000).toISOString(),
          content:
            'Created At: 2026-10-25\nCompleted At: 2026-10-25\nShowing lines 1-1 of 1\n1: hi',
        },
        {
          step_index: 3,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: new Date(agyBase + 3000).toISOString(),
          content: 'Agy stale final',
        },
        'not-json',
        {
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: new Date(agyBase + 4000).toISOString(),
          content: 'bad missing step',
        },
        {
          step_index: 3,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: new Date(agyBase + 117_000).toISOString(),
          content: 'Agy final answer rewritten.',
        },
        {
          step_index: 4,
          source: 'SYSTEM',
          type: 'SYSTEM_MESSAGE',
          created_at: new Date(agyBase + 118_000).toISOString(),
          content: 'SYSTEM_MESSAGE should stay out',
        },
      ])
      writeAgyLines(agyLog('agy-preview'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:00:00Z',
          content: '<USER_REQUEST>\npreview agy prompt\n</USER_REQUEST>',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:00:01Z',
          content: 'preview agy answer',
        },
      ])
      writeAgyLines(agyLog('agy-norow'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:05:00Z',
          content: '<USER_REQUEST>\nfallback agy question\n</USER_REQUEST>',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:05:01Z',
          content: 'fallback agy answer',
        },
      ])
      writeAgyLines(agyLog('agy-parent'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:10:00Z',
          content: 'parent agy prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:10:01Z',
          content: 'parent agy answer',
        },
      ])
      writeAgyLines(agyLog('agy-child'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:11:00Z',
          content: 'child agy secret prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:11:01Z',
          content: 'child agy answer',
        },
      ])
      writeAgyLines(agyLog('agy-orphan'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:12:00Z',
          content: 'orphan agy prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:12:01Z',
          content: 'orphan agy answer',
        },
      ])
      createAgySummaryDb(path.join(roots.agy!, 'conversation_summaries.db'), [
        {
          id: 'agy-main',
          title: 'Agy named title',
          preview: 'Preview ignored when named',
          uris: ['https://example.com/x', agyUri],
          last: '2026-10-25 09:49:00.074501+00:00',
        },
        {
          id: 'agy-preview',
          title: '',
          preview: 'Preview agy title',
          uris: [],
          last: '2026-10-25 10:00:05+00:00',
        },
        {
          id: 'agy-parent',
          title: 'Parent agy',
          preview: '',
          uris: [agyUri],
          last: '2026-10-25 10:10:02+00:00',
        },
        {
          id: 'agy-child',
          title: 'Child must hide',
          preview: '',
          uris: [agyUri],
          last: '2026-10-25 10:11:02+00:00',
          parent: 'agy-parent',
        },
        {
          id: 'agy-orphan',
          title: 'Orphan agy',
          preview: '',
          uris: [],
          last: '2026-10-25 10:12:02+00:00',
          parent: 'missing-parent',
        },
        {
          id: 'agy-rowonly',
          title: 'Row only agy',
          preview: '',
          uris: [agyUri],
          last: '2026-10-25 10:15:00+00:00',
        },
      ])
      mkdirSync(path.join(roots.agy!, 'conversations'), { recursive: true })
      writeFileSync(path.join(roots.agy!, 'conversations', 'agy-rowonly.db'), 'x')
      writeAgyLines(agyLog('agy-acp-old').replace(roots.agy!, roots.agyAcp!), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-10-25T10:20:00Z',
          content: 'acp agy prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-10-25T10:20:01Z',
          content: 'acp agy answer',
        },
      ])
      createAgySummaryDb(
        path.join(roots.agyAcp!, 'conversation_summaries.db'),
        [
          {
            id: 'agy-acp-old',
            title: 'ACP old schema',
            preview: '',
            uris: [agyUri],
            last: '2026-10-25 10:20:02+00:00',
          },
        ],
        true,
      )

      const agLog = (id: string, dir = roots.antigravity!): string =>
        path.join(dir, 'brain', id, '.system_generated', 'logs', 'transcript_full.jsonl')
      writeAgyLines(agLog('ag-stable'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-11-07T00:12:00Z',
          content: '<USER_REQUEST>\nFix antigravity login\n</USER_REQUEST>',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-11-07T00:12:01Z',
          content: 'Checking login.',
          tool_calls: [{ name: 'read_file', args: { Path: '/work/site/login.ts' } }],
        },
        {
          step_index: 2,
          source: 'MODEL',
          type: 'GENERIC',
          created_at: '2026-11-07T00:12:02Z',
          content: 'Created At: x\n1: code',
        },
        {
          step_index: 3,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-11-07T00:12:03Z',
          content: 'Antigravity stable reply',
        },
      ])
      writeAgyLines(agLog('ag-norow'), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-11-07T00:20:00Z',
          content: 'no row antigravity prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-11-07T00:20:01Z',
          content: 'no row antigravity answer',
        },
      ])
      mkdirSync(path.join(roots.antigravity!, 'conversations'), { recursive: true })
      writeFileSync(path.join(roots.antigravity!, 'conversations', 'ag-stable.db'), 'x')
      writeFileSync(path.join(roots.antigravity!, 'conversations', 'ag-norow.db'), 'x')
      writeFileSync(path.join(roots.antigravity!, 'conversations', 'ag-notranscript.db'), 'x')
      createAgySummaryDb(path.join(roots.antigravity!, 'conversation_summaries.db'), [
        {
          id: 'ag-stable',
          title: '',
          preview: 'Preview antigravity title',
          uris: [agUri],
          last: '2026-11-07 00:12:46.60116+00:00',
        },
      ])
      writeAgyLines(agLog('ag-stable', roots.antigravityInsiders!), [
        {
          step_index: 0,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-11-07T00:30:00Z',
          content: 'insiders antigravity prompt',
        },
        {
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-11-07T00:30:01Z',
          content: 'insiders antigravity answer',
        },
      ])
      mkdirSync(path.join(roots.antigravityInsiders!, 'conversations'), { recursive: true })
      writeFileSync(path.join(roots.antigravityInsiders!, 'conversations', 'ag-stable.db'), 'x')
      createAgySummaryDb(path.join(roots.antigravityInsiders!, 'conversation_summaries.db'), [
        {
          id: 'ag-stable',
          title: 'Insiders antigravity',
          preview: '',
          uris: [],
          last: '2026-11-07 00:30:05+00:00',
        },
      ])
    }
    const dimBase = Date.parse('2026-12-23T01:00:00.000Z')
    const dimDbPath = path.join(roots.dim!, 'rust', 'dimcode.sqlite')
    mkdirSync(path.dirname(dimDbPath), { recursive: true })
    const dimSqlite = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (dbPath: string) => {
        exec(sql: string): void
        prepare(sql: string): {
          run(...params: unknown[]): unknown
          all(...params: unknown[]): unknown[]
        }
        close(): void
      }
    }
    const dimDb = new dimSqlite.DatabaseSync(dimDbPath)
    dimDb.exec(
      `PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
      CREATE TABLE agent_store_format (version INTEGER NOT NULL PRIMARY KEY CHECK (version = 53));
      CREATE TABLE agent_sessions (session_id TEXT NOT NULL PRIMARY KEY, config TEXT NOT NULL, created_at_ms INTEGER NOT NULL CHECK(created_at_ms >= 0), leader_session_id TEXT REFERENCES agent_sessions(session_id), origin TEXT NOT NULL DEFAULT 'unknown' CHECK (origin IN ('client', 'acp', 'internal', 'unknown', 'automation')));
      CREATE INDEX agent_sessions_by_leader ON agent_sessions(leader_session_id);
      CREATE TABLE timeline_branches (session_id TEXT NOT NULL, branch_id TEXT NOT NULL, info TEXT NOT NULL, sequence INTEGER NOT NULL CHECK (sequence >= 0), PRIMARY KEY (session_id, branch_id), FOREIGN KEY (session_id) REFERENCES agent_sessions(session_id));
      CREATE TABLE timeline_content (session_id TEXT NOT NULL, hash TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (session_id, hash), FOREIGN KEY (session_id) REFERENCES agent_sessions(session_id));
      CREATE TABLE timeline_events (session_id TEXT NOT NULL, branch_id TEXT NOT NULL, sequence INTEGER NOT NULL CHECK (sequence > 0), last_sequence INTEGER NOT NULL CHECK (last_sequence >= sequence), kind TEXT NOT NULL, body TEXT NOT NULL, event_id TEXT, context_render INTEGER NOT NULL DEFAULT 0, context_state INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (session_id, branch_id, sequence), FOREIGN KEY (session_id, branch_id) REFERENCES timeline_branches(session_id, branch_id));
      CREATE INDEX timeline_events_users ON timeline_events(session_id, branch_id, kind, json_type(body,'$.record.event.data.user'), sequence) WHERE json_type(body,'$.record.event.data.user') IS NOT NULL;
      CREATE TABLE session_metadata (session_id TEXT NOT NULL PRIMARY KEY REFERENCES agent_sessions(session_id), revision INTEGER NOT NULL CHECK (revision > 0), title TEXT, title_source TEXT CHECK (title_source IN ('auto', 'manual')), CHECK ((title IS NULL) = (title_source IS NULL)));
      CREATE TABLE session_catalog (session_id TEXT NOT NULL PRIMARY KEY REFERENCES agent_sessions(session_id), updated_at_ms INTEGER NOT NULL CHECK (updated_at_ms >= 0), preview TEXT, cwd TEXT NOT NULL);
      CREATE INDEX session_catalog_by_activity ON session_catalog(updated_at_ms DESC, session_id);
      INSERT INTO agent_store_format (version) VALUES (53);`,
    )
    const dimSeq: Record<string, number> = {}
    const dimInsertEvent = dimDb.prepare(
      'INSERT INTO timeline_events (session_id, branch_id, sequence, last_sequence, kind, body, event_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    const dimInsertBranch = dimDb.prepare(
      'INSERT INTO timeline_branches (session_id, branch_id, info, sequence) VALUES (?, ?, ?, ?)',
    )
    const dimUpdateBranch = dimDb.prepare(
      'UPDATE timeline_branches SET sequence = ? WHERE session_id = ? AND branch_id = ?',
    )
    const dimTouchCatalog = dimDb.prepare(
      'UPDATE session_catalog SET updated_at_ms = MAX(updated_at_ms, ?) WHERE session_id = ?',
    )
    const dimInsertSession = dimDb.prepare(
      'INSERT INTO agent_sessions (session_id, config, created_at_ms, leader_session_id, origin) VALUES (?, ?, ?, ?, ?)',
    )
    const dimInsertCatalog = dimDb.prepare(
      'INSERT INTO session_catalog (session_id, updated_at_ms, preview, cwd) VALUES (?, ?, ?, ?)',
    )
    const dimInsertMeta = dimDb.prepare(
      'INSERT INTO session_metadata (session_id, revision, title, title_source) VALUES (?, 1, ?, ?)',
    )
    const dimSession = (
      sid: string,
      leader: string,
      model: string,
      at: number,
      cwd: string,
      preview: string,
      title?: string,
    ): void => {
      dimInsertSession.run(
        sid,
        JSON.stringify({ model: { providerId: 'magpie', modelId: model }, cwd }),
        at,
        leader || null,
        leader ? 'internal' : 'client',
      )
      dimInsertBranch.run(sid, 'main', '{}', 0)
      dimInsertCatalog.run(sid, at, preview || null, cwd)
      if (title !== undefined) dimInsertMeta.run(sid, title, 'auto')
      dimSeq[`${sid}|main`] = 0
    }
    const dimNext = (sid: string, branch = 'main'): number => {
      const key = `${sid}|${branch}`
      dimSeq[key] = (dimSeq[key] ?? 0) + 1
      dimUpdateBranch.run(dimSeq[key], sid, branch)
      return dimSeq[key]!
    }
    const dimEvent = (
      sid: string,
      branch: string,
      kind: string,
      at: number,
      data: Record<string, unknown>,
      parentCallId?: string,
    ): void => {
      const seq = dimNext(sid, branch)
      const [type, name] = kind.split('/')
      const event: Record<string, unknown> = {
        id: `evt_${sid}_${seq}`,
        sequence: seq,
        create_at: at,
        type,
        name,
        data,
      }
      if (parentCallId) event.parent_call_id = parentCallId
      const body = JSON.stringify({
        encoding: 'event',
        record: { event, refs: null, trace: null, batch_end: seq },
      })
      dimInsertEvent.run(sid, branch, seq, seq, kind, body, `evt_${sid}_${seq}`)
      dimTouchCatalog.run(at, sid)
    }
    const dimOutput = (
      sid: string,
      kind: string,
      requestId: string,
      at: number,
      deltas: string[],
    ): void => {
      const first = (dimSeq[`${sid}|main`] ?? 0) + 1
      const records = deltas.map((delta, i) => {
        const seq = dimNext(sid)
        const [type, name] = kind.split('/')
        return {
          event: {
            id: `evt_${sid}_${seq}`,
            sequence: seq,
            create_at: at + i * 10,
            type,
            name,
            data: { request_id: requestId, delta },
          },
          refs: null,
          trace: null,
          batch_end: seq,
        }
      })
      const last = dimSeq[`${sid}|main`] ?? first
      const body = JSON.stringify({
        encoding: 'output',
        request_id: requestId,
        started_at: at,
        records,
      })
      dimInsertEvent.run(sid, 'main', first, last, kind, body, null)
      dimTouchCatalog.run(at + (deltas.length - 1) * 10, sid)
    }
    const dimUserData = (...texts: string[]) => ({
      user: { content: texts.map((text) => ({ type: 'text', text })) },
    })
    const dimShop = 'ses_dim_shop'
    const dimFork = 'ses_dim_fork'
    const dimMember = 'ses_dim_member'
    const dimIdle = 'ses_dim_idle'
    const dimLegacy = 'ses_dim_legacy'
    dimSession(
      dimShop,
      '',
      'claude-opus-5-5',
      dimBase,
      '/work/dim/shop',
      'Shop preview',
      'Dim Shop title',
    )
    dimInsertBranch.run(dimShop, 'br_side', '{}', 0)
    dimEvent(dimShop, 'main', 'input/message', dimBase + 1000, {
      user: {
        content: [
          { type: 'text', text: 'Shop first prompt' },
          { type: 'text', text: '<dim-skill name="go">Use go list.</dim-skill>' },
          { type: 'text', text: '<dim-skilled>keep me</dim-skilled>' },
        ],
      },
    })
    dimOutput(dimShop, 'step/thinking', 'req_1', dimBase + 1100, ['hidden ', 'thinking'])
    dimOutput(dimShop, 'step/text', 'req_1', dimBase + 1200, ['Shop ', 'answer ', 'stream.'])
    dimEvent(dimShop, 'main', 'step/tool-call', dimBase + 1500, {
      calls: [
        { id: 'call_1', name: 'list_dir', input: { path: '.' } },
        { id: 'call_2', name: 'agent', input: { action: 'spawn', task: 'Count lines' } },
        { id: 'call_3', name: 'noop', input: {} },
      ],
    })
    dimEvent(dimShop, 'main', 'step/tool-completed', dimBase + 1600, {
      call_id: 'call_1',
      result: { content: [{ type: 'text', text: 'main.go\nshop.go' }], isError: false },
    })
    dimEvent(dimShop, 'main', 'step/tool-result', dimBase + 1650, {
      results: [
        { call_id: 'call_1', result: { content: [{ type: 'text', text: 'duplicate result' }] } },
        { call_id: 'call_2', result: 'counted 30 lines' },
        { call_id: 'call_3', result: { content: [{ type: 'image' }] } },
      ],
    })
    dimEvent(
      dimShop,
      'main',
      'input/message',
      dimBase + 1700,
      dimUserData('Nested secret prompt'),
      'call_2',
    )
    dimEvent(
      dimShop,
      'main',
      'step/text',
      dimBase + 1750,
      { request_id: 'req_nested', delta: 'Nested secret text' },
      'call_2',
    )
    dimEvent(dimShop, 'main', 'input/message', dimBase + 1800, {
      blocks: [{ type: 'raw', text: '<dim-agent-report>hidden report</dim-agent-report>' }],
    })
    const dimForkCut = dimSeq[`${dimShop}|main`]!
    dimEvent(dimShop, 'main', 'input/message', dimBase + 2000, { text: 'Legacy text prompt' })
    dimOutput(dimShop, 'step/text', 'req_2', dimBase + 2100, ['Second reply.'])
    const dimBadSeq = dimNext(dimShop)
    dimInsertEvent.run(dimShop, 'main', dimBadSeq, dimBadSeq, 'step/text', '{}', 'evt_bad')
    dimTouchCatalog.run(dimBase + 2150, dimShop)
    dimEvent(dimShop, 'br_side', 'input/message', dimBase + 2200, dimUserData('Side branch prompt'))
    dimSession(dimFork, '', 'claude-opus-5-5', dimBase + 4000, '/work/dim/fork', '')
    const dimCopiedRows = dimDb
      .prepare(
        "SELECT sequence, last_sequence, kind, body, event_id FROM timeline_events WHERE session_id = ? AND branch_id = 'main' AND sequence <= ? ORDER BY sequence",
      )
      .all(dimShop, dimForkCut) as Array<{
      sequence: number
      last_sequence: number
      kind: string
      body: string
      event_id: string | null
    }>
    for (const copied of dimCopiedRows) {
      dimInsertEvent.run(
        dimFork,
        'main',
        Number(copied.sequence),
        Number(copied.last_sequence),
        copied.kind,
        copied.body,
        copied.event_id,
      )
    }
    dimSeq[`${dimFork}|main`] = dimForkCut
    dimUpdateBranch.run(dimForkCut, dimFork, 'main')
    dimEvent(dimFork, 'main', 'session/forked', dimBase + 4000, {})
    dimEvent(dimFork, 'main', 'input/message', dimBase + 4100, dimUserData('Fork own prompt'))
    dimOutput(dimFork, 'step/text', 'req_f', dimBase + 4200, ['Fork own answer.'])
    dimSession(
      dimMember,
      dimShop,
      'claude-haiku-5',
      dimBase + 1600,
      '/work/dim/shop',
      'Member preview',
    )
    dimEvent(dimMember, 'main', 'input/message', dimBase + 1700, dimUserData('Member task prompt'))
    dimEvent(dimMember, 'main', 'step/text', dimBase + 1750, {
      request_id: 'req_m',
      delta: 'Member task answer',
    })
    dimSession(dimIdle, '', 'claude-opus-5-5', dimBase + 3000, '/work/dim/idle', '')
    dimEvent(dimIdle, 'main', 'input/message', dimBase + 3100, {
      blocks: [{ type: 'raw', text: '<dim-agent-message>hi</dim-agent-message>' }],
    })
    dimSession(
      dimLegacy,
      '',
      'claude-opus-5-5',
      dimBase + 5000,
      '/work/dim/legacy',
      'Legacy preview',
    )
    dimEvent(dimLegacy, 'main', 'input/message', dimBase + 5100, { text: 'Legacy-only prompt' })
    dimOutput(dimLegacy, 'step/text', 'req_l', dimBase + 5200, ['Legacy-only answer.'])
    dimDb.close()
    const dimBadDb = new dimSqlite.DatabaseSync(path.join(root, 'dim-bad.sqlite'))
    dimBadDb.exec('CREATE TABLE agent_sessions (session_id TEXT PRIMARY KEY)')
    dimBadDb.close()

    const dshWrite = (dirPath: string, name: string, rows: unknown[]) => {
      mkdirSync(dirPath, { recursive: true })
      writeFileSync(path.join(dirPath, name), jsonl(...rows))
    }
    const dshMainDir = path.join(roots.dsh!, 'sessions', 'proj-a', 'sess-alpha')
    mkdirSync(dshMainDir, { recursive: true })
    dshWrite(dshMainDir, 'session.v1.jsonl', [
      {
        type: 'session',
        version: 2,
        id: 'dsh-old',
        cwd: '/work/dsh/old',
        createdAt: Date.parse('2026-12-23T01:00:00.000Z'),
      },
      {
        type: 'user/message',
        seq: 0,
        time: Date.parse('2026-12-23T01:00:01.000Z'),
        data: {
          source: { kind: 'user' },
          content: [{ type: 'text', text: 'Old generation prompt' }],
        },
      },
    ])
    const dshMainRows: unknown[] = [
      {
        type: 'session',
        version: 2,
        id: 'dsh-main',
        cwd: '/work/dsh/main',
        createdAt: Date.parse('2026-12-23T02:00:00.000Z'),
        isSeeded: false,
        seedLength: 0,
        delegationDepth: 0,
      },
      {
        type: 'user/message',
        seq: 0,
        time: Date.parse('2026-12-23T02:00:01.000Z'),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Main alpha prompt' }] },
      },
      {
        type: 'assistant/message',
        seq: 1,
        time: Date.parse('2026-12-23T02:00:01.200Z'),
        data: {
          message: {
            role: 'assistant',
            content: [
              { type: 'thinking', thinking: 'hidden thinking' },
              { type: 'text', text: 'Main answer stream.' },
              { type: 'image', source: { type: 'base64' } },
            ],
          },
        },
      },
      {
        type: 'tool/call',
        seq: 2,
        time: Date.parse('2026-12-23T02:00:02.000Z'),
        data: { callId: 'call_1', name: 'bash', arguments: '{"cmd":"ls -la","nested":{"a":1}}' },
      },
      {
        type: 'tool/result',
        seq: 3,
        time: Date.parse('2026-12-23T02:00:03.000Z'),
        data: {
          callId: 'call_1',
          message: {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: 'call_1',
                content: [{ type: 'text', text: 'file-a\nfile-b' }],
              },
            ],
          },
        },
      },
      {
        type: 'tool/result',
        seq: 4,
        time: Date.parse('2026-12-23T02:00:04.000Z'),
        data: {
          callId: 'call_1',
          message: {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: 'call_1',
                content: [{ type: 'text', text: 'file-a\nfile-b' }],
              },
            ],
          },
        },
      },
      {
        type: 'tool/call',
        seq: 5,
        time: Date.parse('2026-12-23T02:00:05.000Z'),
        data: { callId: 'call_2', name: 'noop', arguments: '{}' },
      },
      {
        type: 'tool/result',
        seq: 6,
        time: Date.parse('2026-12-23T02:00:06.000Z'),
        data: {
          callId: 'call_2',
          message: {
            role: 'tool',
            toolCallId: 'call_2',
            content: [{ type: 'text', text: 'noop done' }],
          },
        },
      },
      {
        type: 'user/message',
        seq: 7,
        time: Date.parse('2026-12-23T02:00:06.200Z'),
        data: {
          source: { kind: 'skill-invocation' },
          content: [{ type: 'text', text: 'Hidden skill prompt' }],
        },
      },
      {
        type: 'assistant/message',
        seq: 8,
        time: Date.parse('2026-12-23T02:00:06.400Z'),
        data: {
          message: {
            role: 'assistant',
            content: [{ type: 'thinking', thinking: 'only thinking' }],
          },
        },
      },
      { seq: 9, delta: 'stream chunk without type' },
      '{ broken: true',
      {
        type: 'user/message',
        seq: 10,
        time: Date.parse('2026-12-23T02:00:07.000Z'),
        data: { source: { kind: 'user' }, content: 'Second question' },
      },
      {
        type: 'assistant/message',
        seq: 11,
        time: Date.parse('2026-12-23T02:00:08.000Z'),
        data: {
          message: { role: 'assistant', content: [{ type: 'text', text: 'Second answer.' }] },
        },
      },
      {
        type: 'session/title',
        seq: 12,
        time: Date.parse('2026-12-23T02:00:09.000Z'),
        data: { title: 'DSH Main title' },
      },
    ]
    const dshMainRaw = dshMainRows.map((row) => JSON.stringify(row))
    const dshMainCut = Math.ceil(dshMainRaw.length / 2)
    const dshFrame1 = zstdCompressSync(
      Buffer.from(dshMainRaw.slice(0, dshMainCut).join('\n') + '\n'),
    )
    const dshFrame2 = zstdCompressSync(Buffer.from(dshMainRaw.slice(dshMainCut).join('\n') + '\n'))
    mkdirSync(dshMainDir, { recursive: true })
    writeFileSync(
      path.join(dshMainDir, 'session.v2.jsonl.zstd'),
      Buffer.concat([dshFrame1, dshFrame2]),
    )

    const dshForkDir = path.join(roots.dsh!, 'sessions', 'proj-b', 'sess-fork')
    dshWrite(dshForkDir, 'session.jsonl', [
      {
        type: 'session',
        version: 1,
        id: 'dsh-fork',
        cwd: '/work/dsh/fork',
        createdAt: Date.parse('2026-12-23T02:10:00.000Z'),
        seedLength: 2,
        isSeeded: true,
      },
      {
        type: 'user/message',
        seq: 0,
        time: Date.parse('2026-12-23T02:10:01.000Z'),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Seeded old prompt' }] },
      },
      {
        type: 'assistant/message',
        seq: 1,
        time: Date.parse('2026-12-23T02:10:02.000Z'),
        data: {
          message: { role: 'assistant', content: [{ type: 'text', text: 'Seeded old answer' }] },
        },
      },
      {
        type: 'user/message',
        seq: 2,
        time: Date.parse('2026-12-23T02:10:03.000Z'),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Fork own prompt' }] },
      },
      {
        type: 'assistant/message',
        seq: 3,
        time: Date.parse('2026-12-23T02:10:04.000Z'),
        data: {
          message: { role: 'assistant', content: [{ type: 'text', text: 'Fork own answer' }] },
        },
      },
    ])

    const dshV2ForkDir = path.join(roots.dsh!, 'sessions', 'proj-b', 'sess-v2-fork')
    dshWrite(dshV2ForkDir, 'session.jsonl', [
      {
        type: 'session',
        version: 2,
        id: 'dsh-v2-fork',
        cwd: '/work/dsh/v2-fork',
        createdAt: Date.parse('2026-12-23T02:20:00.000Z'),
        seedLength: 3,
        isSeeded: true,
      },
      {
        type: 'session/title',
        seq: 0,
        time: Date.parse('2026-12-23T02:20:00.500Z'),
        data: { title: 'Copied parent title' },
      },
      {
        type: 'user/message',
        seq: 1,
        time: Date.parse('2026-12-23T02:20:01.000Z'),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'v2 seeded prompt' }] },
      },
      {
        type: 'assistant/message',
        seq: 2,
        time: Date.parse('2026-12-23T02:20:01.500Z'),
        data: {
          message: { role: 'assistant', content: [{ type: 'text', text: 'v2 seeded answer' }] },
        },
      },
      {
        type: 'session/end-seed',
        seq: 3,
        time: Date.parse('2026-12-23T02:20:02.000Z'),
        data: { inherited: true },
      },
      {
        type: 'user/message',
        seq: 4,
        time: Date.parse('2026-12-23T02:20:03.000Z'),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'v2 own prompt' }] },
      },
      {
        type: 'assistant/message',
        seq: 5,
        time: Date.parse('2026-12-23T02:20:04.000Z'),
        data: {
          message: { role: 'assistant', content: [{ type: 'text', text: 'v2 own answer' }] },
        },
      },
    ])

    const dshSubDir = path.join(roots.dsh!, 'sessions', 'proj-a', 'sess-sub')
    dshWrite(dshSubDir, 'session.jsonl', [
      {
        type: 'session',
        version: 2,
        id: 'dsh-sub',
        cwd: '/work/dsh/sub',
        createdAt: Date.parse('2026-12-23T02:30:00.000Z'),
        delegationDepth: 1,
      },
      {
        type: 'user/message',
        seq: 0,
        time: Date.parse('2026-12-23T02:30:01.000Z'),
        data: {
          source: { kind: 'user' },
          content: [{ type: 'text', text: 'Subagent secret prompt' }],
        },
      },
    ])
    dshWrite(path.join(roots.dsh!, 'sessions', 'proj-c', 'sess-bad'), 'session.jsonl', [
      { type: 'not-session', id: 'dsh-bad' },
    ])
    dshWrite(path.join(roots.dsh!, 'sessions', 'proj-d', 'sess-empty'), 'session.jsonl', [
      {
        type: 'session',
        version: 2,
        id: 'dsh-empty',
        createdAt: Date.parse('2026-12-23T02:40:00.000Z'),
      },
    ])

    const raftPiDir = path.join(roots.raft!, 'agents', 'agent-a', '.pi-sessions')
    mkdirSync(raftPiDir, { recursive: true })
    writeFileSync(
      path.join(raftPiDir, '2026-12-23_raft-pi.jsonl'),
      jsonl(
        {
          type: 'session',
          version: 3,
          id: 'raft-pi',
          timestamp: '2026-12-23T04:00:00.000Z',
          cwd: '/work/raft/pi',
        },
        {
          type: 'message',
          id: 'rm1',
          timestamp: '2026-12-23T04:00:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'Raft pi question' }] },
        },
        {
          type: 'message',
          id: 'rm2',
          timestamp: '2026-12-23T04:00:02.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Raft pi answer' }],
          },
        },
      ),
    )
    writeFileSync(path.join(raftPiDir, 'broken.jsonl'), 'not json\n')
    const raftBuiltinDir = path.join(roots.raft!, 'agents', 'agent-b', '.builtin-sessions')
    mkdirSync(raftBuiltinDir, { recursive: true })
    writeFileSync(
      path.join(raftBuiltinDir, '2026-12-23_raft-builtin.jsonl'),
      jsonl(
        {
          type: 'session',
          version: 3,
          id: 'raft-builtin',
          timestamp: '2026-12-23T04:10:00.000Z',
          cwd: '/work/raft/builtin',
        },
        {
          type: 'message',
          id: 'rb1',
          timestamp: '2026-12-23T04:10:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'Raft builtin question' }] },
        },
        {
          type: 'message',
          id: 'rb2',
          timestamp: '2026-12-23T04:10:02.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Raft builtin answer' }],
          },
        },
      ),
    )
    const raftHandoffDir = path.join(roots.raft!, 'runtime-sessions')
    mkdirSync(raftHandoffDir, { recursive: true })
    writeFileSync(
      path.join(raftHandoffDir, 'handoff.jsonl'),
      jsonl(
        { type: 'session', id: 'raft-handoff', cwd: '/work/raft/handoff' },
        {
          type: 'message',
          timestamp: '2026-12-23T04:20:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'Handoff not session' }] },
        },
      ),
    )
    const raftOtherDir = path.join(roots.raft!, 'agents', 'agent-a', 'other')
    mkdirSync(raftOtherDir, { recursive: true })
    writeFileSync(
      path.join(raftOtherDir, 'session.jsonl'),
      jsonl(
        { type: 'session', id: 'raft-other', cwd: '/work/raft/other' },
        {
          type: 'message',
          timestamp: '2026-12-23T04:25:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'Other folder not session' }] },
        },
      ),
    )
    const raftAltRoot = path.join(root, 'raft-alt-root')
    const raftAltDir = path.join(raftAltRoot, 'agents', 'agent-c', '.builtin-sessions')
    mkdirSync(raftAltDir, { recursive: true })
    writeFileSync(
      path.join(raftAltDir, 'alt.jsonl'),
      jsonl(
        { type: 'session', id: 'raft-alt', cwd: '/work/raft/alt' },
        {
          type: 'message',
          timestamp: '2026-12-23T04:30:01.000Z',
          message: {
            role: 'user',
            content: [{ type: 'text', text: 'Alternate root raft question' }],
          },
        },
      ),
    )
    for (const key of envKeys) envBackup[key] = process.env[key]
    process.env.MAGPIE_CLAUDE_SESSIONS_DIR = roots.claude
    process.env.MAGPIE_CODEX_SESSIONS_DIR = roots.codex
    process.env.MAGPIE_PI_SESSIONS_DIR = roots.pi
    process.env.MAGPIE_OH_MY_PI_SESSIONS_DIR = roots.omp
    process.env.MAGPIE_GEMINI_SESSIONS_DIR = roots.gemini
    process.env.MAGPIE_OPENCODE_DB_PATH = opencodeDb
    process.env.MAGPIE_OPENCODE_LEGACY_DIR = path.join(opencodeLegacyRoot, 'storage', 'message')
    process.env.MAGPIE_CLINE_SESSIONS_DIR = roots.cline
    process.env.MAGPIE_GROK_SESSIONS_DIR = roots.grok
    process.env.MAGPIE_KIMI_SESSIONS_DIR = roots.kimi
    process.env.MAGPIE_WORKBUDDY_SESSIONS_DIR = roots.workbuddy + ';' + roots.workbuddyAi
    process.env.MAGPIE_CURSOR_SESSIONS_DIR = roots.cursor
    process.env.MAGPIE_CURSOR_EDITOR_DB = cursorEditorDb
    process.env.MAGPIE_CURSOR_PROJECTS_DIR = cursorProjectsRoot
    process.env.MAGPIE_GROK_DESKTOP_SESSIONS_DIR = grokDesktopRoot
    process.env.MAGPIE_QODER_SESSIONS_DIR = roots.qoder
    process.env.MAGPIE_QODER_CN_SESSIONS_DIR = roots.qoderCn
    process.env.MAGPIE_DROID_SESSIONS_DIR = roots.droid
    process.env.MAGPIE_DEVIN_SESSIONS_DIR = roots.devin
    process.env.MAGPIE_MINIMAX_SESSIONS_DIR = path.join(roots.minimaxData!, 'v2', 'sessions')
    process.env.MAGPIE_ZCODE_DB_PATH = zcodeDbPath
    process.env.MAGPIE_KIROCREW_SESSIONS_DIR = roots.kirocrew
    process.env.MAGPIE_STEPCODE_SESSIONS_DIR = roots.stepcode
    process.env.MAGPIE_ALMA_DB_PATH = almaDb
    process.env.MAGPIE_CINDY_DATA_DIRS = [
      path.join(root, 'cindy-data', 'Cindy'),
      path.join(root, 'cindy-data', 'CindyGlobal'),
    ].join(';')
    process.env.MAGPIE_CATPAW_DB_PATH = path.join(roots.catpawData!, 'globalCache.sqlite')
    process.env.MAGPIE_LIVEAGENT_SESSIONS_DIR = roots.liveagent
    process.env.OMB_DATA_DIR = roots.openmausbotData
    process.env.HERMES_HOME = roots.hermesHome
    process.env.DIMCODE_HOME = roots.dim
    process.env.DSH_HOME = roots.dsh
    process.env.SLOCK_HOME = roots.raft
    process.env.MAGPIE_AGY_DIR = roots.agy
    process.env.MAGPIE_AGY_ACP_DIR = roots.agyAcp
    process.env.MAGPIE_ANTIGRAVITY_DIR = roots.antigravity
    process.env.MAGPIE_ANTIGRAVITY_INSIDERS_DIR = roots.antigravityInsiders
    resetSessionContentCacheForTest()

    app = Fastify({ logger: false })
    await app.register(magpieSessionsMcpRoutes)
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    for (const key of envKeys) {
      if (envBackup[key] === undefined) delete process.env[key]
      else process.env[key] = envBackup[key]
    }
    resetSessionContentCacheForTest()
    rmSync(root, { recursive: true, force: true })
  })

  beforeEach(() => {
    hoisted.recordCalls.length = 0
    hoisted.fullAccessError = null
    hoisted.apiKeyContext = {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test_key',
      permissions: ['*'],
      allowedModels: [],
    }
  })

  function rpc(body: unknown, options: Record<string, unknown> = {}) {
    return app.inject({
      method: 'POST',
      url: '/mcp/magpie/sessions',
      payload: body,
      ...options,
    } as never)
  }

  it('解析 Claude Code、Codex、Gemini 会话正文与工具调用', () => {
    const claude = parseClaudeCodeTranscript(
      jsonl(
        {
          type: 'user',
          sessionId: 'c1',
          cwd: '/repo',
          timestamp: '2026-12-20T10:00:00.000Z',
          message: { role: 'user', content: 'fix login timeout' },
        },
        {
          type: 'assistant',
          timestamp: '2026-12-20T10:01:00.000Z',
          message: {
            role: 'assistant',
            content: [{ type: 'tool_use', name: 'Bash', input: { command: 'rg timeout' } }],
          },
        },
        {
          type: 'user',
          timestamp: '2026-12-20T10:01:05.000Z',
          message: {
            role: 'user',
            content: [{ type: 'tool_result', content: 'src/a.ts:1 timeout' }],
          },
        },
      ),
      '/tmp/claude.jsonl',
    )
    expect(claude.id).toBe('c1')
    expect(claude.cwd).toBe('/repo')
    expect(claude.title).toBe('fix login timeout')
    expect(claude.turns.map((t) => t.role)).toEqual(['user', 'assistant', 'tool'])
    expect(claude.turns[1]!.text).toContain('[tool Bash]')
    expect(claude.turns[2]!.text).toContain('[tool result]')

    const codex = parseCodexTranscript(
      jsonl(
        {
          timestamp: '2026-12-21T08:00:00.000Z',
          type: 'session_meta',
          payload: { id: 'x1', cwd: '/work' },
        },
        {
          timestamp: '2026-12-21T08:00:01.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: 'review timeout' }],
          },
        },
        {
          timestamp: '2026-12-21T08:00:02.000Z',
          type: 'response_item',
          payload: { type: 'custom_tool_call', name: 'shell', arguments: '{"cmd":"rg"}' },
        },
        {
          timestamp: '2026-12-21T08:00:03.000Z',
          type: 'event_msg',
          payload: { type: 'user_message', message: 'review timeout' },
        },
      ),
      '/tmp/codex.jsonl',
    )
    expect(codex.id).toBe('x1')
    expect(codex.cwd).toBe('/work')
    expect(codex.turns.filter((t) => t.role === 'user')).toHaveLength(1)
    expect(codex.turns.some((t) => t.role === 'tool' && t.text.includes('[tool shell]'))).toBe(true)

    const gemini = parseGeminiTranscript(
      JSON.stringify({
        sessionId: 'g1',
        messages: [
          { type: 'user', content: 'rebuild index' },
          { type: 'gemini', content: 'background rebuild' },
        ],
      }),
      '/tmp/session-gemini.json',
    )
    expect(gemini.id).toBe('g1')
    expect(gemini.turns.map((t) => t.role)).toEqual(['user', 'assistant'])
    expect(
      parseTranscriptByAgent('pi', jsonl({ type: 'session', id: 'p1' }), '/tmp/p.jsonl').id,
    ).toBe('p1')
  })

  it('Agent 别名、查询分词与空查询校验', () => {
    expect(normalizeSessionAgent('Claude-Code')).toBe('claude-code')
    expect(normalizeSessionAgent('claude')).toBe('claude-code')
    expect(normalizeSessionAgent('Codex')).toBe('codex')
    expect(normalizeSessionAgent('omp')).toBe('oh-my-pi')
    expect(normalizeSessionAgent('gemini')).toBe('gemini-cli')
    expect(normalizeSessionAgent('')).toBe('')
    expect(() => normalizeSessionAgent('unknown-agent')).toThrow(/unknown agent/)
    expect(parseSessionNeedle('"login timeout" gateway!!')).toEqual(['login timeout', 'gateway'])
    expect(() => searchLocalSessions({ query: '   ', env: process.env })).toThrow(/query is empty/)
    expect(() => searchLocalSessions({ query: '!!!', env: process.env })).toThrow(/no words/)
  })

  it('search_sessions 跨 Agent 搜索、引号短语、Agent/时间过滤与 limit', () => {
    const all = searchLocalSessions({
      query: 'timeout',
      env: process.env,
      now: Date.parse('2026-12-22T00:00:00.000Z'),
    })
    expect(all.hits.map((h) => h.session)).toEqual([
      'codex:codex-sess-1',
      'claude-code:claude-sess-1',
    ])
    expect(all.total).toBe(2)

    const quoted = searchLocalSessions({
      query: '"login timeout"',
      env: process.env,
      now: Date.parse('2026-12-22T00:00:00.000Z'),
    })
    expect(quoted.hits).toHaveLength(1)
    expect(quoted.hits[0]!.session).toBe('claude-code:claude-sess-1')
    expect(quoted.hits[0]!.role).toBe('user')

    const codexOnly = searchLocalSessions({
      query: 'timeout',
      agent: 'codex',
      env: process.env,
      now: Date.parse('2026-12-22T00:00:00.000Z'),
    })
    expect(codexOnly.hits.map((h) => h.session)).toEqual(['codex:codex-sess-1'])

    const recent = searchLocalSessions({
      query: 'timeout',
      days: 2,
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(recent.hits.map((h) => h.session)).toEqual(['codex:codex-sess-1'])

    const limited = searchLocalSessions({
      query: 'timeout',
      limit: 1,
      env: process.env,
      now: Date.parse('2026-12-22T00:00:00.000Z'),
    })
    expect(limited.hits).toHaveLength(1)
    expect(limited.total).toBe(2)
    expect(formatSessionSearchText(limited)).toContain('higher limit')

    const none = searchLocalSessions({ query: 'no-such-phrase', env: process.env })
    expect(none.hits).toHaveLength(0)
    expect(formatSessionSearchText(none)).toContain('No sessions found')

    const cacheSearch = searchLocalSessions({ query: 'eviction policy', env: process.env })
    expect(cacheSearch.hits[0]!.session).toBe('pi:pi-sess-1')
    const vector = searchLocalSessions({ query: 'vector index', env: process.env })
    expect(vector.hits[0]!.session).toBe('gemini-cli:gemini-sess-1')
  })

  it('支持 OpenCode SQLite v1/v2 与旧版 JSON 存储', () => {
    expect(normalizeSessionAgent('OpenCode')).toBe('opencode')
    const opencodeRoots = { opencode: [opencodeDb] }
    const v2Search = searchLocalSessions({
      query: 'schema migration',
      agent: 'opencode',
      env: process.env,
      roots: opencodeRoots,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(v2Search.hits.map((h) => h.session)).toEqual(['opencode:oc-v2'])
    expect(v2Search.hits[0]!.role).toBe('user')

    const v1Tool = searchLocalSessions({
      query: 'widget-count',
      agent: 'opencode',
      env: process.env,
      roots: opencodeRoots,
    })
    expect(v1Tool.hits.map((h) => h.session)).toEqual(['opencode:oc-v1'])
    expect(v1Tool.hits[0]!.role).toBe('tool')
    expect(v1Tool.hits[0]!.snippet).toContain('widget-count: 3')

    const v2Read = readLocalSession({
      session: 'opencode:oc-v2',
      env: process.env,
      roots: opencodeRoots,
    })
    expect(v2Read.title).toBe('OpenCode v2 session')
    expect(v2Read.cwd).toBe('/work/opencode-v2')
    expect(v2Read.turns.map((t) => t.role)).toEqual(['user', 'assistant', 'tool', 'tool'])
    expect(v2Read.text).toContain('Schema migration completed in the v2 store.')
    expect(v2Read.text).toContain('[tool bash]')
    expect(v2Read.text).toContain('extra v2 output')
    expect(v2Read.text).not.toContain('hidden')

    const v1Read = readLocalSession({
      session: 'opencode:oc-v1',
      env: process.env,
      roots: opencodeRoots,
    })
    expect(v1Read.text).toContain('Legacy v1 prompt about widgets')
    expect(v1Read.text).toContain('[tool read]')
    expect(v1Read.text).toContain('[tool result read]')
    expect(v1Read.text).toContain('widget-count: 3')
    expect(v1Read.text).not.toContain('should be ignored')

    const legacyStorage = path.join(opencodeLegacyRoot, 'storage')
    const legacySearch = searchLocalSessions({
      query: 'frobnicator',
      agent: 'opencode',
      env: process.env,
      roots: { opencode: [legacyStorage] },
    })
    expect(legacySearch.hits.map((h) => h.session)).toEqual(['opencode:oc-legacy'])
    const legacyRead = readLocalSession({
      session: 'opencode:oc-legacy',
      env: process.env,
      roots: { opencode: [legacyStorage] },
    })
    expect(legacyRead.turns.map((t) => t.role)).toEqual(['user', 'assistant', 'tool', 'tool'])
    expect(legacyRead.text).toContain('Legacy JSON answer')
    expect(legacyRead.text).toContain('[tool result grep]')
    expect(legacyRead.text).toContain('src/frob.ts:12')

    const databaseWins = searchLocalSessions({
      query: 'frobnicator',
      agent: 'opencode',
      env: process.env,
      roots: { opencode: [opencodeDb, legacyStorage] },
    })
    expect(databaseWins.hits).toHaveLength(0)

    const brokenDb = path.join(root, 'opencode-broken.db')
    writeFileSync(brokenDb, 'this is not a sqlite database')
    const fallback = searchLocalSessions({
      query: 'frobnicator',
      agent: 'opencode',
      env: process.env,
      roots: { opencode: [brokenDb, legacyStorage] },
    })
    expect(fallback.hits.map((h) => h.session)).toEqual(['opencode:oc-legacy'])

    const crossAgent = searchLocalSessions({
      query: 'schema migration',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(crossAgent.hits.some((h) => h.session === 'opencode:oc-v2')).toBe(true)
  })

  it('支持 Cline JSON 存储、子代理文件与损坏文件跳过', () => {
    expect(normalizeSessionAgent('Cline')).toBe('cline')
    const mainSearch = searchLocalSessions({
      query: 'widget pipeline',
      agent: 'cline',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(mainSearch.hits.map((h) => h.session)).toEqual(['cline:cline-sess-1'])
    expect(mainSearch.hits[0]!.role).toBe('user')

    const mainRead = readLocalSession({ session: 'cline:cline-sess-1', env: process.env })
    expect(mainRead.title).toBe('Cline widget pipeline session')
    expect(mainRead.cwd).toBe('/work/cline')
    expect(mainRead.turns.map((t) => t.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(mainRead.text).toContain('[tool read_file]')
    expect(mainRead.text).toContain('[tool result]')
    expect(mainRead.text).toContain('widget.ts:1 const widget = 1')
    expect(mainRead.text).toContain('The widget pipeline is fixed.')
    expect(mainRead.text).not.toContain('internal thought')

    const subagent = readLocalSession({ session: 'cline:agent-2', env: process.env })
    expect(subagent.title).toBe('Investigate the subagent secret')
    expect(subagent.turns.map((t) => t.role)).toEqual(['user', 'assistant'])
    expect(() => readLocalSession({ session: 'cline:broken-session', env: process.env })).toThrow(
      /no session/,
    )

    const crossAgent = searchLocalSessions({
      query: 'subagent secret',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(crossAgent.hits.some((h) => h.session === 'cline:agent-2')).toBe(true)
  })

  it('支持 Grok Build CLI updates.jsonl 分片聚合、工具调用与子代理', () => {
    expect(normalizeSessionAgent('grok-cli')).toBe('grok')
    expect(normalizeSessionAgent('grok-build')).toBe('grok-build')
    const mainSearch = searchLocalSessions({
      query: 'grok widget',
      agent: 'grok',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(mainSearch.hits.map((h) => h.session)).toEqual(['grok:grok-sess-1'])
    expect(mainSearch.hits[0]!.role).toBe('user')

    const mainRead = readLocalSession({ session: 'grok:grok-sess-1', env: process.env })
    expect(mainRead.title).toBe('Grok widget session')
    expect(mainRead.cwd).toBe('/work/grok')
    expect(mainRead.turns.map((t) => t.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(mainRead.turns[0]!.text).toBe('Investigate the grok widget')
    expect(mainRead.turns[1]!.text).toBe('Checking the widget')
    expect(mainRead.text).toContain('[tool read_file]')
    expect(mainRead.text).toContain('grok.ts:1 widget = 1')
    expect(mainRead.text).toContain('All good')
    expect(mainRead.text).not.toContain('synthetic hidden prompt')
    expect(mainRead.text).not.toContain('compaction summary secret')
    expect(mainRead.text).not.toContain('internal grok thought')
    expect(mainRead.text).not.toContain('should be hidden')

    const subagent = readLocalSession({ session: 'grok:grok-sub-1', env: process.env })
    expect(subagent.title).toBe('Grok subagent task')
    expect(subagent.turns.map((t) => t.role)).toEqual(['user', 'assistant'])
    expect(subagent.text).toContain('Grok subagent secret task')
    expect(() => readLocalSession({ session: 'grok:grok-broken', env: process.env })).toThrow(
      /no session/,
    )

    const crossAgent = searchLocalSessions({
      query: 'subagent secret',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(crossAgent.hits.some((h) => h.session === 'grok:grok-sub-1')).toBe(true)
  })

  it('支持 Kimi Code wire.jsonl 分片事件、旧版导入记录、分叉与子代理', () => {
    expect(normalizeSessionAgent('kimi-code')).toBe('kimi')
    const mainSearch = searchLocalSessions({
      query: 'kimi widget',
      agent: 'kimi',
      env: process.env,
    })
    expect(mainSearch.hits.map((h) => h.session)).toEqual(['kimi:kimi-sess-1'])
    const mainRead = readLocalSession({ session: 'kimi:kimi-sess-1', env: process.env })
    expect(mainRead.title).toBe('Kimi widget session')
    expect(mainRead.cwd).toBe('/work/kimi')
    expect(mainRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'tool',
      'tool',
      'assistant',
      'assistant',
    ])
    expect(mainRead.turns[0]!.text).toBe('Investigate the kimi widget')
    expect(mainRead.turns[1]!.text).toBe('[tool read_file] {"path":"kimi.ts"}')
    expect(mainRead.turns[2]!.text).toBe('[tool result read_file] kimi.ts:1 widget = 1')
    expect(mainRead.turns[3]!.text).toBe('Checking the kimi widget')
    expect(mainRead.turns[4]!.text).toBe('All good')
    expect(mainRead.text).not.toContain('skill activation hidden')
    expect(mainRead.text).not.toContain('internal kimi thought')
    expect(mainRead.text).not.toContain('loop echo duplicate')

    const subagent = readLocalSession({ session: 'kimi:kimi-sess-1-agent-1', env: process.env })
    expect(subagent.title).toBe('Kimi subagent secret task')
    expect(subagent.text).toContain('Kimi subagent done')
    const crossAgent = searchLocalSessions({ query: 'kimi subagent done', env: process.env })
    expect(crossAgent.hits.some((h) => h.session === 'kimi:kimi-sess-1-agent-1')).toBe(true)

    const legacy = readLocalSession({ session: 'kimi:kimi-sess-old', env: process.env })
    expect(legacy.title).toBe('Kimi legacy session')
    expect(legacy.cwd).toBe('/work/kimi-indexed')
    expect(legacy.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'tool', 'tool'])
    expect(legacy.turns[2]!.text).toContain('[tool search_files] {"q":"widget"}')
    expect(legacy.turns[3]!.text).toBe('[tool result search_files] legacy tool output')

    const fork = readLocalSession({ session: 'kimi:kimi-sess-fork', env: process.env })
    expect(fork.title).toBe('Kimi forked session')
    expect(fork.turns.map((turn) => turn.text)).toEqual(['fork own prompt', 'Fork answer'])
    expect(fork.text).not.toContain('source copied prompt')
    expect(() => readLocalSession({ session: 'kimi:kimi-broken', env: process.env })).toThrow(
      'no session',
    )
  })
  it('支持 WorkBuddy / WorkBuddy AI / CodeBuddy Code 会话与子代理', () => {
    expect(normalizeSessionAgent('workbuddy-ai')).toBe('workbuddy')
    expect(normalizeSessionAgent('codebuddy')).toBe('workbuddy')
    const mainSearch = searchLocalSessions({
      query: 'workbuddy widget',
      agent: 'workbuddy',
      env: process.env,
    })
    expect(mainSearch.hits.map((h) => h.session)).toContain('workbuddy:wb-sess-1')
    const mainRead = readLocalSession({ session: 'workbuddy:wb-sess-1', env: process.env })
    expect(mainRead.title).toBe('WorkBuddy widget session')
    expect(mainRead.cwd).toBe('/work/workbuddy-meta')
    expect(mainRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(mainRead.turns[0]!.text).toBe('Investigate the workbuddy widget')
    expect(mainRead.turns[1]!.text).toBe('Checking the workbuddy')
    expect(mainRead.turns[2]!.text).toBe('[tool read_file] {"path":"workbuddy.ts"}')
    expect(mainRead.turns[3]!.text).toBe('[tool result read_file] workbuddy.ts:1 widget = 1')
    expect(mainRead.turns[4]!.text).toBe('All good')
    expect(mainRead.text).not.toContain('wb system noise')
    expect(mainRead.text).not.toContain('<user_query>')
    expect(mainRead.text).not.toContain('internal workbuddy reasoning')

    const subagent = readLocalSession({
      session: 'workbuddy:wb-sess-1-agent-wb',
      env: process.env,
    })
    expect(subagent.title).toBe('WorkBuddy subagent secret task')
    expect(subagent.text).toContain('WorkBuddy subagent done')
    const crossAgent = searchLocalSessions({ query: 'workbuddy subagent done', env: process.env })
    expect(crossAgent.hits.some((h) => h.session === 'workbuddy:wb-sess-1-agent-wb')).toBe(true)

    const aiRead = readLocalSession({ session: 'workbuddy:cb-sess-1', env: process.env })
    expect(aiRead.title).toBe('CodeBuddy AI session title')
    expect(aiRead.cwd).toBe('/work/codebuddy')
    expect(aiRead.turns.map((turn) => turn.text)).toEqual([
      'Check the codebuddy widget',
      'CodeBuddy answer',
    ])
    expect(aiRead.text).not.toContain('@scene:workspace')
    expect(() => readLocalSession({ session: 'workbuddy:wb-broken', env: process.env })).toThrow(
      'no session',
    )
  })
  it('支持 Cursor CLI store.db SQLite 与 protobuf 会话', () => {
    expect(normalizeSessionAgent('cursor-cli')).toBe('grok-build')
    expect(normalizeSessionAgent('Cursor')).toBe('grok-build')
    const mainSearch = searchLocalSessions({
      query: '"investigate the cursor widget"',
      agent: 'grok-build',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(mainSearch.hits.map((h) => h.session)).toEqual(['grok-build:cursor-chat-1'])
    expect(mainSearch.hits[0]!.role).toBe('user')

    const archivedSearch = searchLocalSessions({
      query: 'archived cursor prompt',
      agent: 'grok-build',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(archivedSearch.hits.some((h) => h.session === 'grok-build:cursor-chat-1')).toBe(true)

    const mainRead = readLocalSession({ session: 'grok-build:cursor-chat-1', env: process.env })
    expect(mainRead.title).toBe('Cursor widget session')
    expect(mainRead.cwd).toBe('/work/cursor-widget')
    expect(mainRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(mainRead.turns[0]!.text).toBe('Archived cursor prompt about widgets')
    expect(mainRead.turns[1]!.text).toBe('Investigate the cursor widget')
    expect(mainRead.turns[2]!.text).toBe('Checking the cursor widget')
    expect(mainRead.turns[3]!.text).toBe('[tool read_file] {\"path\":\"cursor.ts\"}')
    expect(mainRead.turns[4]!.text).toBe('[tool result read_file] cursor.ts:1 widget = 1')
    expect(mainRead.turns[5]!.text).toBe('Cursor all good')
    expect(mainRead.text).toContain('Archived cursor prompt about widgets')
    expect(mainRead.text).not.toContain('hidden cursor context')
    expect(mainRead.text).not.toContain('secret cursor reasoning')
    expect(mainRead.text).not.toContain('only cursor context')
    expect(mainRead.text).not.toContain('cursor system noise')
    expect(mainRead.text).not.toContain('<user_query>')

    const crossAgent = searchLocalSessions({
      query: 'investigate the cursor widget',
      env: process.env,
    })
    expect(crossAgent.hits.some((h) => h.session === 'grok-build:cursor-chat-1')).toBe(true)
    expect(() =>
      readLocalSession({ session: 'grok-build:cursor-broken', env: process.env }),
    ).toThrow('no session')
  })
  it('支持 Cursor IDE 编辑器 state.vscdb 与项目松散转录', () => {
    const editorRead = readLocalSession({ session: 'grok-build:editor-chat-1', env: process.env })
    expect(editorRead.title).toBe('Cursor editor chat')
    expect(editorRead.cwd).toBe('/work/cursor-editor')
    expect(editorRead.turns.map((turn) => turn.role)).toEqual(['user', 'assistant'])
    expect(editorRead.turns[0]!.text).toBe('Inspect editor bubble')
    expect(editorRead.turns[1]!.text).toBe('Editor assistant reply')
    expect(editorRead.text).not.toContain('editor hidden')

    const editorSearch = searchLocalSessions({
      query: 'inspect editor bubble',
      agent: 'grok-build',
      env: process.env,
    })
    expect(editorSearch.hits.map((hit) => hit.session)).toEqual(['grok-build:editor-chat-1'])
    expect(editorSearch.hits[0]!.role).toBe('user')

    const mergeRead = readLocalSession({ session: 'grok-build:editor-chat-2', env: process.env })
    expect(mergeRead.title).toBe('Cursor editor wins')
    expect(mergeRead.cwd).toBe('/work/cursor-merge')
    expect(mergeRead.text).toContain('Editor DB question')
    expect(mergeRead.text).toContain('Editor DB answer')
    expect(mergeRead.text).not.toContain('Stale loose')

    const looseRead = readLocalSession({ session: 'grok-build:loose-chat-1', env: process.env })
    expect(looseRead.title).toBe('Inspect loose transcript')
    expect(looseRead.turns.map((turn) => turn.role)).toEqual(['user', 'assistant'])
    expect(looseRead.text).toContain('Loose assistant reply')
    expect(looseRead.text).not.toContain('loose hidden reasoning')
    expect(looseRead.text).not.toContain('loose context only')

    const nestedRead = readLocalSession({ session: 'grok-build:loose-chat-2', env: process.env })
    expect(nestedRead.title).toBe('Nested loose question')
    expect(nestedRead.text).toContain('Nested loose answer')

    const looseSearch = searchLocalSessions({
      query: 'inspect loose transcript',
      agent: 'grok-build',
      env: process.env,
    })
    expect(looseSearch.hits.some((hit) => hit.session === 'grok-build:loose-chat-1')).toBe(true)
    expect(() =>
      readLocalSession({ session: 'grok-build:editor-empty', env: process.env }),
    ).toThrow('no session')
    expect(() =>
      readLocalSession({ session: 'grok-build:loose-broken', env: process.env }),
    ).toThrow('no session')
  })
  it('支持 Grok Build Desktop agent-host-daemon 原生会话并优先于旧 Cursor 副本', () => {
    expect(normalizeSessionAgent('grok-desktop')).toBe('grok-build')
    expect(normalizeSessionAgent('grok-build')).toBe('grok-build')
    expect(normalizeSessionAgent('cursor')).toBe('grok-build')
    expect(normalizeSessionAgent('grok-cli')).toBe('grok')
    const desktopSearch = searchLocalSessions({
      query: 'inspect grok desktop session',
      agent: 'grok-build',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(desktopSearch.hits.map((hit) => hit.session)).toEqual(['grok-build:grok-desktop-1'])
    expect(desktopSearch.hits[0]!.role).toBe('user')

    const read = readLocalSession({ session: 'grok-build:grok-desktop-1', env: process.env })
    expect(read.title).toBe('Grok desktop native chat')
    expect(read.cwd).toBe('/work/grok-desktop')
    expect(read.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'assistant',
      'tool',
      'user',
    ])
    expect(read.turns.map((turn) => turn.text)).toEqual([
      'Inspect grok desktop session',
      'Checking desktop store',
      '[tool read_file] {"path":"desktop.ts"}',
      'Desktop answer',
      '[tool result read_file] desktop.ts:1 widget = 1',
      'Plain desktop follow-up',
    ])
    expect(read.turns[0]!.time).toBe('2026-12-06T02:11:00.000Z')
    expect(read.turns[1]!.time).toBe('2026-12-06T02:11:00.000Z')
    expect(read.text).toContain('Plain desktop follow-up')
    expect(read.text).not.toContain('hidden desktop')
    expect(read.text).not.toContain('Stale desktop')

    const crossAgent = searchLocalSessions({
      query: 'plain desktop follow-up',
      env: process.env,
    })
    expect(crossAgent.hits.some((hit) => hit.session === 'grok-build:grok-desktop-1')).toBe(true)
    for (const badId of [
      'grok-desktop-wrong-schema',
      'grok-desktop-imported',
      'grok-desktop-mismatch',
    ]) {
      expect(() => readLocalSession({ session: `grok-build:${badId}`, env: process.env })).toThrow(
        'no session',
      )
    }
  })
  it('支持 Qoder 与 Qoder CN 的 Claude 兼容 projects 会话及子代理过滤', () => {
    expect(normalizeSessionAgent('qoder-cli')).toBe('qoder')
    expect(normalizeSessionAgent('Qoder CN')).toBe('qoder-cn')
    const qoderSearch = searchLocalSessions({
      query: 'investigate qoder widget',
      agent: 'qoder',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(qoderSearch.hits.map((hit) => hit.session)).toEqual(['qoder:qoder-sess-1'])
    expect(qoderSearch.hits[0]!.role).toBe('user')

    const qoderRead = readLocalSession({ session: 'qoder:qoder-sess-1', env: process.env })
    expect(qoderRead.title).toBe('Qoder summary title')
    expect(qoderRead.cwd).toBe('/work/qoder')
    expect(qoderRead.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'tool'])
    expect(qoderRead.turns.map((turn) => turn.text)).toEqual([
      'Investigate qoder widget',
      '[tool read_file] {"path":"qoder.ts"}\nQoder assistant answer',
      '[tool result] qoder.ts:1 widget = 1',
    ])
    const subRead = readLocalSession({ session: 'qoder:qoder-sub-1', env: process.env })
    expect(subRead.cwd).toBe('/work/qoder-sub')
    expect(subRead.text).toContain('Subagent qoder answer')
    expect(() => readLocalSession({ session: 'qoder:qoder-journal', env: process.env })).toThrow(
      'no session',
    )
    const noisySearch = searchLocalSessions({
      query: 'journal noise',
      agent: 'qoder',
      env: process.env,
    })
    expect(noisySearch.hits).toEqual([])

    const cnSearch = searchLocalSessions({
      query: 'investigate qoder cn widget',
      agent: 'qoder-cn',
      env: process.env,
    })
    expect(cnSearch.hits.map((hit) => hit.session)).toEqual(['qoder-cn:qoder-cn-sess-1'])
    const cnRead = readLocalSession({
      session: 'qoder-cn:qoder-cn-sess-1',
      env: process.env,
    })
    expect(cnRead.title).toBe('Qoder CN custom title')
    expect(cnRead.cwd).toBe('/work/qoder-cn')
    expect(cnRead.turns.map((turn) => turn.text)).toEqual([
      'Investigate qoder cn widget',
      'Qoder CN answer',
    ])
    const crossAgent = searchLocalSessions({ query: 'qoder cn answer', env: process.env })
    expect(crossAgent.hits.some((hit) => hit.session === 'qoder-cn:qoder-cn-sess-1')).toBe(true)
  })
  it('支持 Droid 会话与 fork 复制前缀跳过', () => {
    expect(normalizeSessionAgent('factory')).toBe('droid')
    expect(normalizeSessionAgent('Factory Droid')).toBe('droid')
    const droidSearch = searchLocalSessions({
      query: 'investigate droid widget',
      agent: 'droid',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(droidSearch.hits.map((hit) => hit.session)).toEqual(['droid:droid-sess-1'])
    expect(droidSearch.hits[0]!.role).toBe('user')
    const droidRead = readLocalSession({ session: 'droid:droid-sess-1', env: process.env })
    expect(droidRead.title).toBe('Droid widget session')
    expect(droidRead.cwd).toBe('/work/droid')
    expect(droidRead.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'assistant'])
    expect(droidRead.turns.map((turn) => turn.text)).toEqual([
      'Investigate droid widget',
      'Checking droid widget\n[tool read_file] {"path":"droid.ts"}',
      'Droid answer',
    ])
    expect(droidRead.text).not.toContain('droid noise')

    const forkRead = readLocalSession({ session: 'droid:droid-fork-1', env: process.env })
    expect(forkRead.title).toBe('Droid fork follow-up')
    expect(forkRead.cwd).toBe('/work/droid-fork')
    expect(forkRead.turns.map((turn) => turn.text)).toEqual([
      'Droid fork follow-up',
      'Droid fork answer',
    ])
    expect(forkRead.text).not.toContain('Copied stale')
    const staleSearch = searchLocalSessions({
      query: 'copied stale droid',
      agent: 'droid',
      env: process.env,
    })
    expect(staleSearch.hits).toEqual([])
    const crossAgent = searchLocalSessions({ query: 'droid fork answer', env: process.env })
    expect(crossAgent.hits.some((hit) => hit.session === 'droid:droid-fork-1')).toBe(true)
  })
  it('支持 Devin CLI 文件存储 log.jsonl 与 sessions.db 数据库会话', () => {
    expect(normalizeSessionAgent('Devin CLI')).toBe('devin')
    expect(normalizeSessionAgent('devin-cli')).toBe('devin')
    const fileSearch = searchLocalSessions({
      query: 'investigate devin file widget',
      agent: 'devin',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(fileSearch.hits.map((hit) => hit.session)).toEqual(['devin:devin-file-1'])
    expect(fileSearch.hits[0]!.role).toBe('user')
    const fileRead = readLocalSession({ session: 'devin:devin-file-1', env: process.env })
    expect(fileRead.title).toBe('Devin file session')
    expect(fileRead.cwd).toBe('/work/devin-file')
    expect(fileRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'assistant',
    ])
    expect(fileRead.turns.map((turn) => turn.text)).toEqual([
      'Investigate devin file widget',
      'Checking devin file widget',
      '[tool read_file] {"path":"devin.ts"}',
      'Devin file answer',
    ])
    expect(fileRead.text).not.toContain('context noise')
    expect(fileRead.text.match(/Investigate devin file widget/g)).toHaveLength(1)
    expect(fileRead.text.match(/Devin file answer/g)).toHaveLength(1)

    const dbSearch = searchLocalSessions({
      query: 'investigate devin db widget',
      agent: 'devin',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(dbSearch.hits.map((hit) => hit.session)).toEqual(['devin:devin-db-1'])
    const dbRead = readLocalSession({ session: 'devin:devin-db-1', env: process.env })
    expect(dbRead.title).toBe('Devin db session')
    expect(dbRead.cwd).toBe('/work/devin-db')
    expect(dbRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'assistant',
    ])
    expect(dbRead.turns.map((turn) => turn.text)).toEqual([
      'Investigate devin db widget',
      'Checking devin db widget',
      '[tool run_command] {"cmd":"npm test"}',
      'Devin db answer',
    ])
    expect(dbRead.text).not.toContain('context noise')
    expect(dbRead.text.match(/Devin db answer/g)).toHaveLength(1)

    const dupRead = readLocalSession({ session: 'devin:devin-dup-1', env: process.env })
    expect(dupRead.title).toBe('Devin db wins')
    expect(dupRead.cwd).toBe('/work/devin-dup-db')
    expect(dupRead.turns.map((turn) => turn.text)).toEqual([
      'Devin duplicate db prompt',
      'Devin duplicate db answer',
    ])
    const oldSearch = searchLocalSessions({
      query: 'devin duplicate old file',
      agent: 'devin',
      env: process.env,
    })
    expect(oldSearch.hits).toEqual([])
    const crossAgent = searchLocalSessions({ query: 'devin db answer', env: process.env })
    expect(crossAgent.hits.some((hit) => hit.session === 'devin:devin-db-1')).toBe(true)
  })
  it('支持 MiniMax Code 快照/消息历史、UTF-16 提示范围与运行时数据库标题', () => {
    expect(normalizeSessionAgent('MiniMax Code')).toBe('minimax-code')
    expect(normalizeSessionAgent('minimax-cli')).toBe('minimax-code')
    const snapshotSearch = searchLocalSessions({
      query: 'say hello in one word',
      agent: 'minimax-code',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(snapshotSearch.hits.map((hit) => hit.session)).toEqual([
      'minimax-code:mvs_3868aaa2dadc41d9b20b948cdc22fae4',
    ])
    expect(snapshotSearch.hits[0]!.role).toBe('user')
    const toolSearch = searchLocalSessions({
      query: 'all tests passed',
      agent: 'minimax-code',
      env: process.env,
    })
    expect(toolSearch.hits.map((hit) => hit.session)).toEqual([
      'minimax-code:mvs_3868aaa2dadc41d9b20b948cdc22fae4',
    ])
    expect(toolSearch.hits[0]!.role).toBe('tool')
    const summarySearch = searchLocalSessions({
      query: 'compacted minimax summary',
      agent: 'minimax-code',
      env: process.env,
    })
    expect(summarySearch.hits).toEqual([])
    const minimaxRead = readLocalSession({
      session: 'minimax-code:mvs_3868aaa2dadc41d9b20b948cdc22fae4',
      env: process.env,
    })
    expect(minimaxRead.title).toBe('MiniMax greeting')
    expect(minimaxRead.cwd).toBe('/work/minimax')
    expect(minimaxRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
      'tool',
      'user',
      'assistant',
    ])
    expect(minimaxRead.turns.map((turn) => turn.text)).toEqual([
      'Say hello in one word.',
      'Hello',
      'Second question',
      'Running check\n[tool bash] {"command":"npm test"}',
      'All tests passed',
      'Emoji 😀 prompt',
      'Emoji answer',
    ])
    expect(minimaxRead.text).not.toContain('hidden rules')
    expect(minimaxRead.text).not.toContain('ignore')
    expect(minimaxRead.text).not.toContain('Compacted minimax summary')
    expect(minimaxRead.text.match(/Say hello in one word\./g)).toHaveLength(1)
    expect(minimaxRead.text.match(/\bHello\b/g)).toHaveLength(1)

    const fallbackRead = readLocalSession({
      session: 'minimax-code:mvs_fallback',
      env: process.env,
    })
    expect(fallbackRead.title).toBe('Fallback minimax title prompt')
    expect(fallbackRead.cwd).toBeUndefined()
    expect(fallbackRead.turns.map((turn) => turn.text)).toEqual([
      'Fallback minimax title prompt',
      'Fallback minimax answer',
    ])
    const crossAgent = searchLocalSessions({ query: 'fallback minimax answer', env: process.env })
    expect(crossAgent.hits.some((hit) => hit.session === 'minimax-code:mvs_fallback')).toBe(true)
  })
  it('支持 ZCode 数据库会话的 sequence 排序、来源过滤、工具部件与默认标题回退', () => {
    expect(normalizeSessionAgent('zcode')).toBe('zcode')
    expect(normalizeSessionAgent('z-code')).toBe('zcode')
    expect(normalizeSessionAgent('zcode-cli')).toBe('zcode')
    const seqSearch = searchLocalSessions({
      query: 'echo foxtrot',
      agent: 'zcode',
      env: process.env,
      now: Date.parse('2026-12-22T12:00:00.000Z'),
    })
    expect(seqSearch.hits.map((hit) => hit.session)).toEqual(['zcode:ses_zcT'])
    expect(seqSearch.hits[0]!.role).toBe('user')
    for (const contextQuery of ['india juliet', 'mike november', 'november oscar', 'kilo lima']) {
      const contextSearch = searchLocalSessions({
        query: contextQuery,
        agent: 'zcode',
        env: process.env,
      })
      expect(contextSearch.hits).toEqual([])
    }
    const zcodeRead = readLocalSession({ session: 'zcode:ses_zcT', env: process.env })
    expect(zcodeRead.title).toBe('alpha bravo')
    expect(zcodeRead.cwd).toBe('/work/zcode')
    expect(zcodeRead.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'user',
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(zcodeRead.turns.map((turn) => turn.text)).toEqual([
      'alpha bravo',
      'charlie delta',
      'echo foxtrot',
      'golf hotel',
      'Checking zcode',
      '[tool read_file] {"path":"zcode.ts"}',
      '[tool result read_file] zcode ok',
      'ZCode final answer',
    ])
    for (const contextText of ['india juliet', 'mike november', 'november oscar', 'kilo lima']) {
      expect(zcodeRead.text).not.toContain(contextText)
    }
    const namedRead = readLocalSession({ session: 'zcode:ses_zcNamed', env: process.env })
    expect(namedRead.title).toBe('ZCode named title')
    expect(namedRead.cwd).toBe('/work/zcode-named')
    expect(namedRead.turns.map((turn) => turn.text)).toEqual([
      'Named zcode question',
      'Named zcode answer',
    ])
    const crossAgent = searchLocalSessions({ query: 'named zcode answer', env: process.env })
    expect(crossAgent.hits.some((hit) => hit.session === 'zcode:ses_zcNamed')).toBe(true)
  })
  it('支持 Kiro Crew JSONL 会话的 Header 校验、human 来源过滤、远程工作目录与主目录发现', () => {
    expect(normalizeSessionAgent('kirocrew')).toBe('kirocrew')
    expect(normalizeSessionAgent('kiro-crew')).toBe('kirocrew')
    expect(normalizeSessionAgent('kiro')).toBe('kirocrew')
    expect(normalizeSessionAgent('kirocrew-cli')).toBe('kirocrew')
    const found = searchLocalSessions({
      query: 'kiro omega reply',
      agent: 'kirocrew',
      env: process.env,
      now: Date.parse('2026-12-22T13:00:00.000Z'),
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['kirocrew:crew-alpha'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const skipped of [
      'tool payload skipped',
      'status notice skipped',
      'notice payload skipped',
      'notice null assistant skipped',
      'scheduled non human skipped',
      'relay queued skipped',
      'retracted user skipped',
      'remote injected skipped',
      'private crew secret',
      'huge crew header prompt',
      'hidden crew',
      'bad name crew',
      'wrong type crew',
    ]) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'kirocrew', env: process.env }).hits,
      ).toEqual([])
    }
    const read = readLocalSession({ session: 'kirocrew:crew-alpha', env: process.env })
    expect(read.title).toBe('Kiro crew named title')
    expect(read.cwd).toBe('/work/kirocrew')
    expect(read.updatedAt).toBe('2026-12-22T12:30:00.000Z')
    expect(read.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'user',
      'user',
      'assistant',
    ])
    expect(read.turns.map((turn) => turn.text)).toEqual([
      'kiro omega prompt',
      'kiro omega reply',
      'legacy crew question',
      'second crew human prompt',
      'kiro crew final reply',
    ])
    const remote = readLocalSession({ session: 'kirocrew:crew-remote', env: process.env })
    expect(remote.title).toBe('remote crew prompt')
    expect(remote.cwd).toBeUndefined()
    expect(remote.turns.map((turn) => turn.text)).toEqual([
      'remote crew prompt',
      'remote crew answer',
    ])
    const homeSearch = searchLocalSessions({
      query: 'home resolved answer',
      agent: 'kirocrew',
      env: { KIROCREW_HOME: roots.kirocrewHome } as NodeJS.ProcessEnv,
    })
    expect(homeSearch.hits.map((hit) => hit.session)).toEqual(['kirocrew:crew-home'])
  })
  it('支持 Step Code 的 Pi 格式会话、子目录边界、Agent 目录与独立会话目录发现', () => {
    expect(normalizeSessionAgent('stepcode')).toBe('stepcode')
    expect(normalizeSessionAgent('step')).toBe('stepcode')
    expect(normalizeSessionAgent('step-code')).toBe('stepcode')
    expect(normalizeSessionAgent('step-code-cli')).toBe('stepcode')
    const found = searchLocalSessions({
      query: 'step alpha answer',
      agent: 'stepcode',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['stepcode:step-main'])
    expect(found.hits[0]!.role).toBe('assistant')
    expect(
      searchLocalSessions({ query: 'nested step secret', agent: 'stepcode', env: process.env })
        .hits,
    ).toEqual([])
    const read = readLocalSession({ session: 'stepcode:step-main', env: process.env })
    expect(read.title).toBe('step alpha question')
    expect(read.cwd).toBe('/work/step')
    expect(read.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'tool', 'assistant'])
    expect(read.turns[0]!.text).toBe('step alpha question')
    expect(read.turns[1]!.text).toContain('step alpha answer')
    expect(read.turns[1]!.text).toContain('[tool read]')
    expect(read.turns[1]!.text).toContain('"path":"step.ts"')
    expect(read.turns[2]!.text).toBe('step tool result')
    expect(read.turns[3]!.text).toBe('step final answer')
    const envSearch = searchLocalSessions({
      query: 'step env answer',
      agent: 'stepcode',
      env: { STEP_CODING_AGENT_DIR: roots.stepcodeEnvAgent } as NodeJS.ProcessEnv,
    })
    expect(envSearch.hits.map((hit) => hit.session)).toEqual(['stepcode:step-env'])
    const flatSearch = searchLocalSessions({
      query: 'step flat answer',
      agent: 'stepcode',
      env: {
        STEP_CODING_AGENT_DIR: path.join(root, 'stepcode-empty-agent'),
        STEP_CODING_AGENT_SESSION_DIR: roots.stepcodeFlat,
      } as NodeJS.ProcessEnv,
    })
    expect(flatSearch.hits.map((hit) => hit.session)).toEqual(['stepcode:step-flat'])
    const relativeFlat = searchLocalSessions({
      query: 'step flat answer',
      agent: 'stepcode',
      env: {
        STEP_CODING_AGENT_DIR: roots.stepcodeEnvAgent,
        STEP_CODING_AGENT_SESSION_DIR: 'relative-flat',
      } as NodeJS.ProcessEnv,
    })
    expect(relativeFlat.hits).toEqual([])
  })
  it('支持 Cindy 的 Pi 会话、子代理运行目录、数据目录发现与边界过滤', () => {
    expect(normalizeSessionAgent('cindy')).toBe('cindy')
    expect(normalizeSessionAgent('cindy-desktop')).toBe('cindy')
    const found = searchLocalSessions({
      query: 'cindy alpha answer',
      agent: 'cindy',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['cindy:cindy-main'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const skipped of ['cindy notes secret', 'cindy deep secret', 'cindy deep run secret']) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'cindy', env: process.env }).hits,
      ).toEqual([])
    }
    const read = readLocalSession({ session: 'cindy:cindy-main', env: process.env })
    expect(read.title).toBe('cindy alpha prompt')
    expect(read.cwd).toBe('/work/cindy')
    expect(read.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'assistant'])
    expect(read.turns[0]!.text).toBe('cindy alpha prompt')
    expect(read.turns[1]!.text).toContain('cindy alpha answer')
    expect(read.turns[1]!.text).toContain('[tool read]')
    expect(read.turns[2]!.text).toBe('cindy final answer')
    const child = searchLocalSessions({
      query: 'cindy child answer',
      agent: 'cindy',
      env: process.env,
    })
    expect(child.hits.map((hit) => hit.session)).toEqual(['cindy:cindy-child'])
    const childRead = readLocalSession({ session: 'cindy:cindy-child', env: process.env })
    expect(childRead.cwd).toBe('/work/cindy-child')
    expect(childRead.turns.map((turn) => turn.text)).toEqual([
      'cindy child prompt',
      'cindy child answer',
    ])
    const globalRead = readLocalSession({ session: 'cindy:cindy-global', env: process.env })
    expect(globalRead.title).toBe('cindy global prompt')
    expect(globalRead.cwd).toBe('/work/cindy-global')
    expect(() => readLocalSession({ session: 'cindy:cindy-empty', env: process.env })).toThrow()
    const isolated = searchLocalSessions({
      query: 'cindy global prompt',
      agent: 'cindy',
      env: { MAGPIE_CINDY_DATA_DIRS: path.join(root, 'cindy-empty-data') } as NodeJS.ProcessEnv,
    })
    expect(isolated.hits).toEqual([])
    if (process.platform === 'win32') {
      const appDataSearch = searchLocalSessions({
        query: 'cindy appdata answer',
        agent: 'cindy',
        env: { APPDATA: roots.cindyAppData } as NodeJS.ProcessEnv,
      })
      expect(appDataSearch.hits.map((hit) => hit.session)).toEqual(['cindy:cindy-app'])
    }
  })
  it('支持 OpenMausBot messages.db 的主对话解析、工具活动、bots.json 标题与工作目录、usage 时间与数据目录发现', () => {
    expect(normalizeSessionAgent('openmausbot')).toBe('openmausbot')
    expect(normalizeSessionAgent('mausbot')).toBe('openmausbot')
    expect(normalizeSessionAgent('omb')).toBe('openmausbot')
    const found = searchLocalSessions({
      query: 'omb alpha answer',
      agent: 'openmausbot',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['openmausbot:omb-main'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const skipped of ['omb notice secret', 'omb digest secret', 'omb greeting secret']) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'openmausbot', env: process.env }).hits,
      ).toEqual([])
    }
    const main = readLocalSession({ session: 'openmausbot:omb-main', env: process.env })
    expect(main.title).toBe('OpenMausBot named thread')
    expect(main.cwd).toBe('/work/omb')
    expect(main.updatedAt).toBe('2026-12-22T17:05:00.000Z')
    expect(main.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'tool',
      'tool',
      'assistant',
    ])
    expect(main.turns.map((turn) => turn.text)).toEqual([
      'omb alpha prompt',
      'omb alpha answer',
      '[tool read] {"path":"omb.ts"}',
      '[tool result read] omb tool ok\n[image]',
      '[tool bash] run ls',
      '[tool result bash] omb shell ok',
      'omb options answer',
    ])
    const def = readLocalSession({ session: 'openmausbot:omb-default', env: process.env })
    expect(def.title).toBe('omb default prompt')
    expect(def.cwd).toBeUndefined()
    expect(def.turns.map((turn) => turn.text)).toEqual(['omb default prompt', 'omb default answer'])
    expect(() =>
      readLocalSession({ session: 'openmausbot:omb-greeting', env: process.env }),
    ).toThrow()
    const envSearch = searchLocalSessions({
      query: 'omb env answer',
      agent: 'openmausbot',
      env: { OMB_DATA_DIR: roots.openmausbotEnvData } as NodeJS.ProcessEnv,
    })
    expect(envSearch.hits.map((hit) => hit.session)).toEqual(['openmausbot:omb-env'])
    const envRead = readLocalSession({
      session: 'openmausbot:omb-env',
      env: { OMB_DATA_DIR: roots.openmausbotEnvData } as NodeJS.ProcessEnv,
    })
    expect(envRead.title).toBe('OpenMausBot env title')
    expect(envRead.cwd).toBe('/work/omb-env')
    const badSearch = searchLocalSessions({
      query: 'omb alpha answer',
      agent: 'openmausbot',
      env: { MAGPIE_OPENMAUSBOT_DB_PATH: path.join(root, 'omb-bad.sqlite') } as NodeJS.ProcessEnv,
    })
    expect(badSearch.hits).toEqual([])
  })
  it('支持 Hermes Agent state.db 的主档案与 profiles 多档案、压缩摘要、隐藏与 model_only 过滤、工具调用、回退去重与旧版 schema', () => {
    expect(normalizeSessionAgent('hermes')).toBe('hermes')
    expect(normalizeSessionAgent('hermes-agent')).toBe('hermes')
    expect(normalizeSessionAgent('hermes-cli')).toBe('hermes')
    expect(() => parseTranscriptByAgent('hermes', '', 'state.db')).toThrow()

    const found = searchLocalSessions({
      query: 'How do I like Go tests run',
      agent: 'hermes',
      env: process.env,
    })
    expect(found.hits).toHaveLength(1)
    const mainSession = found.hits[0]!.session
    expect(mainSession.startsWith('hermes:h')).toBe(true)
    expect(mainSession.endsWith('-hr-main')).toBe(true)
    for (const skipped of ['session resumed', 'Remember the plan', 'Check the Makefile first']) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'hermes', env: process.env }).hits,
      ).toEqual([])
    }
    const main = readLocalSession({ session: mainSession, env: process.env })
    expect(main.title).toBe('Hermes named task')
    expect(main.cwd).toBe('/work/hermes')
    expect(main.updatedAt).toBe('2026-12-22T18:02:00.000Z')
    expect(main.turns.map((turn) => turn.role)).toEqual([
      'user',
      'user',
      'tool',
      'tool',
      'assistant',
      'user',
      'user',
      'assistant',
    ])
    expect(main.turns.map((turn) => turn.text)).toEqual([
      'How do I like Go tests run?',
      '[image]',
      '[tool read_file] {\n  "path": "Makefile"\n}',
      '[tool result read_file] test:\n\tgo test -race ./...',
      'You run them with -race.',
      `${hermesCurrentSummary}\nThe user asked how they like Go tests run.\n${hermesHandoffEnd}`,
      'Always add -count=1 too.',
      'Noted: -race and -count=1.',
    ])

    const dedupeHit = searchLocalSessions({
      query: 'dedupe original prompt',
      agent: 'hermes',
      env: process.env,
    }).hits[0]!
    const dedupe = readLocalSession({ session: dedupeHit.session, env: process.env })
    expect(dedupe.title).toBe('dedupe original prompt')
    expect(dedupe.turns.map((turn) => turn.text)).toEqual([
      'dedupe original prompt',
      'dedupe answer',
      'dedupe later prompt',
    ])
    expect(dedupe.updatedAt).toBe('2026-12-22T18:00:22.000Z')

    const edgeHit = searchLocalSessions({
      query: 'edge answer',
      agent: 'hermes',
      env: process.env,
    }).hits[0]!
    const edge = readLocalSession({ session: edgeHit.session, env: process.env })
    expect(edge.title).toBe('Hermes edge task')
    expect(edge.cwd).toBe('/work/edge')
    expect(edge.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'assistant',
      'tool',
      'tool',
      'user',
      'user',
    ])
    expect(edge.turns.map((turn) => turn.text)).toEqual([
      'not-json',
      'edge answer',
      '[image]',
      '[tool result bash] encoded tool output',
      '[tool write_file] {\n  "path": "edge.ts",\n  "content": "x"\n}',
      '[END OF PRIOR CONTEXT — COMPACTION SUMMARY BELOW]\n\n[CONTEXT SUMMARY]: old summary',
      'merged prior question',
    ])
    expect(edge.updatedAt).toBe('2026-12-22T18:00:35.000Z')

    const workHit = searchLocalSessions({
      query: 'work profile answer',
      agent: 'hermes',
      env: process.env,
    }).hits[0]!
    const work = readLocalSession({ session: workHit.session, env: process.env })
    expect(work.title).toBe('Work profile session')
    expect(work.cwd).toBe('/work/profile')
    expect(work.updatedAt).toBe('2026-12-22T18:05:02.000Z')
    expect(work.turns.map((turn) => turn.text)).toEqual([
      'work profile question',
      'work profile answer',
    ])

    const rootShared = searchLocalSessions({
      query: 'hermes shared prompt root',
      agent: 'hermes',
      env: process.env,
    }).hits[0]!
    const profileShared = searchLocalSessions({
      query: 'hermes shared prompt profile',
      agent: 'hermes',
      env: process.env,
    }).hits[0]!
    expect(rootShared.session).not.toBe(profileShared.session)
    expect(rootShared.session.startsWith('hermes:h')).toBe(true)
    expect(profileShared.session.startsWith('hermes:h')).toBe(true)
    expect(rootShared.session.endsWith('-shared-id')).toBe(true)
    expect(profileShared.session.endsWith('-shared-id')).toBe(true)
    const rootSharedRead = readLocalSession({ session: rootShared.session, env: process.env })
    expect(rootSharedRead.title).toBe('Root shared id')
    expect(rootSharedRead.cwd).toBe('/work/root-shared')
    expect(rootSharedRead.updatedAt).toBe('2026-12-22T17:52:00.000Z')
    expect(readLocalSession({ session: profileShared.session, env: process.env }).title).toBe(
      'Profile shared id',
    )
    const allShared = searchLocalSessions({
      query: 'hermes shared prompt',
      agent: 'hermes',
      env: process.env,
    })
    expect(new Set(allShared.hits.map((hit) => hit.session)).size).toBe(2)

    const profileHomeEnv = {
      HERMES_HOME: path.join(roots.hermesHome!, 'profiles', 'work'),
    } as NodeJS.ProcessEnv
    const oldHit = searchLocalSessions({
      query: 'old schema question',
      agent: 'hermes',
      env: profileHomeEnv,
    }).hits[0]!
    const old = readLocalSession({ session: oldHit.session, env: process.env })
    expect(old.title).toBe('old schema question')
    expect(old.turns.map((turn) => turn.text)).toEqual(['old schema question', 'old schema answer'])
    expect(
      searchLocalSessions({
        query: 'old schema question',
        agent: 'hermes',
        env: { HERMES_HOME: path.join(root, 'hermes-bad') } as NodeJS.ProcessEnv,
      }).hits,
    ).toEqual([])
    expect(
      searchLocalSessions({
        query: 'old schema question',
        agent: 'hermes',
        env: { HERMES_HOME: path.join(root, 'hermes-missing') } as NodeJS.ProcessEnv,
      }).hits,
    ).toEqual([])
    if (process.platform === 'win32') {
      const localEnv = { LOCALAPPDATA: roots.hermesLocalAppData } as NodeJS.ProcessEnv
      const localHit = searchLocalSessions({
        query: 'hermes localappdata answer',
        agent: 'hermes',
        env: localEnv,
      }).hits[0]!
      const local = readLocalSession({ session: localHit.session, env: localEnv })
      expect(local.title).toBe('Hermes LocalAppData session')
      expect(local.cwd).toBe('/work/local')
      expect(local.updatedAt).toBe('2026-12-22T18:10:02.000Z')
      expect(local.turns.map((turn) => turn.text)).toEqual([
        'hermes localappdata prompt',
        'hermes localappdata answer',
      ])
    }
  })
  it('支持 LiveAgent / K-brain 的 session.jsonl 会话、两层目录、fork 正文、子代理排除与主目录发现', () => {
    expect(normalizeSessionAgent('liveagent')).toBe('liveagent')
    expect(normalizeSessionAgent('k-brain')).toBe('liveagent')
    expect(normalizeSessionAgent('live-agent')).toBe('liveagent')
    const found = searchLocalSessions({
      query: 'liveagent alpha answer',
      agent: 'liveagent',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['liveagent:la-main'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const skipped of [
      'liveagent hidden reasoning',
      'liveagent background notice',
      'liveagent injected notice',
      'liveagent background authored',
      'liveagent subagent secret',
      'liveagent hidden secret',
      'liveagent broken first line',
      'liveagent bad id secret',
    ]) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'liveagent', env: process.env }).hits,
      ).toEqual([])
    }
    const main = readLocalSession({ session: 'liveagent:la-main', env: process.env })
    expect(main.title).toBe('LiveAgent named title')
    expect(main.cwd).toBe('/work/liveagent')
    expect(main.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(main.turns.map((turn) => turn.text)).toEqual([
      'liveagent alpha prompt',
      'liveagent alpha answer',
      '[tool read] {"path":"liveagent.ts"}',
      '[tool result read] liveagent tool ok',
      'liveagent final answer',
    ])
    const flat = readLocalSession({ session: 'liveagent:la-flat', env: process.env })
    expect(flat.title).toBe('liveagent flat prompt')
    expect(flat.cwd).toBe('/work/liveagent-flat')
    expect(flat.turns.map((turn) => turn.text)).toEqual([
      'liveagent flat prompt',
      'liveagent flat answer',
    ])
    const fork = readLocalSession({ session: 'liveagent:la-fork', env: process.env })
    expect(fork.title).toBe('liveagent fork copied prompt')
    expect(fork.turns.map((turn) => turn.text)).toEqual([
      'liveagent fork copied prompt',
      'liveagent fork copied answer',
      'liveagent fork new prompt',
      'liveagent fork new answer',
    ])
    expect(() =>
      readLocalSession({ session: 'liveagent:task-la-main-1', env: process.env }),
    ).toThrow()
    expect(() => readLocalSession({ session: 'liveagent:la-empty', env: process.env })).toThrow()
    const homeSearch = searchLocalSessions({
      query: 'liveagent env answer',
      agent: 'liveagent',
      env: { LIVEAGENT_HOME: roots.liveagentHome } as NodeJS.ProcessEnv,
    })
    expect(homeSearch.hits.map((hit) => hit.session)).toEqual(['liveagent:la-env'])
    const homeRead = readLocalSession({
      session: 'liveagent:la-env',
      env: { LIVEAGENT_HOME: roots.liveagentHome } as NodeJS.ProcessEnv,
    })
    expect(homeRead.title).toBe('LiveAgent env title')
    expect(homeRead.cwd).toBe('/work/liveagent-env')
  })
  it('支持 CatPaw globalCache.sqlite 的主对话解析、子代理统计边界、标题与工作目录规则及数据目录发现', () => {
    expect(normalizeSessionAgent('catpaw')).toBe('catpaw')
    expect(normalizeSessionAgent('cat-paw')).toBe('catpaw')
    expect(normalizeSessionAgent('catpaw-ide')).toBe('catpaw')
    const found = searchLocalSessions({
      query: 'catpaw alpha answer',
      agent: 'catpaw',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['catpaw:cp-main'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const skipped of [
      'catpaw hidden thinking',
      'catpaw error secret',
      'catpaw child secret prompt',
      'catpaw child tool secret',
      'catpaw reply without prompt',
    ]) {
      expect(
        searchLocalSessions({ query: skipped, agent: 'catpaw', env: process.env }).hits,
      ).toEqual([])
    }
    const main = readLocalSession({ session: 'catpaw:cp-main', env: process.env })
    expect(main.title).toBe('Fix catpaw build')
    expect(main.cwd).toBe('/work/catpaw')
    expect(main.updatedAt).toBe(new Date(cpT + 60_000).toISOString())
    expect(main.turns.map((turn) => turn.role)).toEqual(['user', 'assistant', 'tool', 'tool'])
    expect(main.turns.map((turn) => turn.text)).toEqual([
      'catpaw alpha prompt',
      'catpaw alpha answer',
      '[tool read] {"path":"catpaw.ts"}',
      '[tool result read] catpaw tool ok\n[image]',
    ])
    const untitled = readLocalSession({ session: 'catpaw:cp-untitled', env: process.env })
    expect(untitled.title).toBe('catpaw editor prompt')
    expect(untitled.cwd).toBe('/work/catpaw/ws')
    expect(untitled.turns.map((turn) => turn.text)).toEqual([
      'catpaw editor prompt',
      'catpaw editor answer',
    ])
    const profile = readLocalSession({ session: 'catpaw:cp-profile', env: process.env })
    expect(profile.title).toBe('catpaw long title prompt')
    expect(profile.cwd).toBeUndefined()
    expect(profile.turns.map((turn) => turn.text)).toEqual([
      'catpaw long title prompt',
      'catpaw long title answer',
    ])
    expect(() => readLocalSession({ session: 'catpaw:cp-empty', env: process.env })).toThrow()
    const envSearch = searchLocalSessions({
      query: 'catpaw env answer',
      agent: 'catpaw',
      env: { MAGPIE_CATPAW_DATA_DIR: roots.catpawEnvDir } as NodeJS.ProcessEnv,
    })
    expect(envSearch.hits.map((hit) => hit.session)).toEqual(['catpaw:cp-env'])
    const envRead = readLocalSession({
      session: 'catpaw:cp-env',
      env: { MAGPIE_CATPAW_DATA_DIR: roots.catpawEnvDir } as NodeJS.ProcessEnv,
    })
    expect(envRead.title).toBe('CatPaw env title')
    expect(envRead.cwd).toBe('/work/catpaw-env')
    const badSearch = searchLocalSessions({
      query: 'catpaw alpha answer',
      agent: 'catpaw',
      env: {
        MAGPIE_CATPAW_DB_PATH: path.join(roots.catpawData!, '..', 'catpaw-bad.sqlite'),
      } as NodeJS.ProcessEnv,
    })
    expect(badSearch.hits).toEqual([])
  })
  it('支持 Alma chat_threads.db 的 thread/message 解析、子代理与压缩注记过滤、工作目录与数据目录发现', () => {
    expect(normalizeSessionAgent('alma')).toBe('alma')
    expect(normalizeSessionAgent('alma-chat')).toBe('alma')
    const found = searchLocalSessions({
      query: 'Alma fixed.',
      agent: 'alma',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['alma:thA'])
    expect(found.hits[0]!.role).toBe('assistant')
    for (const toolQuery of ['Bash make ok', 'image-gen', 'mcp_search']) {
      const toolSearch = searchLocalSessions({
        query: toolQuery,
        agent: 'alma',
        env: process.env,
      })
      expect(toolSearch.hits.map((hit) => hit.session)).toEqual(['alma:thA'])
      expect(toolSearch.hits[0]!.role).toBe('tool')
    }
    for (const skipped of [
      'Makefile',
      'Summary of the chat',
      'hidden reasoning',
      'alma hidden',
      'alma cron metadata',
      'alma cron title',
    ]) {
      expect(searchLocalSessions({ query: skipped, agent: 'alma', env: process.env }).hits).toEqual(
        [],
      )
    }
    const read = readLocalSession({ session: 'alma:thA', env: process.env })
    expect(read.title).toBe('Fix build by alma')
    expect(read.cwd).toBe('/work/alma')
    expect(read.updatedAt).toBe('2026-12-22T10:00:30.000Z')
    expect(read.turns.map((turn) => turn.role)).toEqual([
      'user',
      'tool',
      'tool',
      'tool',
      'tool',
      'assistant',
    ])
    expect(read.turns.map((turn) => turn.text)).toEqual([
      'Please fix the alma build',
      '[tool Bash] {"command":"make"}\n[tool result] make ok',
      '[tool Skill] {"skill":"image-gen"}\n[tool result] loaded',
      '[tool Task] not an object\n[tool result] done',
      '[tool mcp_search] {}\n[tool result] {"hits":1}',
      'Alma fixed.',
    ])
    const unnamed = readLocalSession({ session: 'alma:thB', env: process.env })
    expect(unnamed.title).toBe('What is WAL?')
    expect(unnamed.cwd).toBeUndefined()
    expect(unnamed.turns.map((turn) => turn.text)).toEqual(['What   is\nWAL?', 'WAL is a log.'])
    const fallback = readLocalSession({ session: 'alma:thG', env: process.env })
    expect(fallback.title).toBe('Alma unnamed prompt')
    expect(fallback.turns.map((turn) => turn.text)).toEqual([
      'Alma unnamed\nprompt',
      'Alma unnamed answer',
    ])
    for (const hiddenId of ['thC', 'thD', 'thE', 'thF']) {
      expect(() => readLocalSession({ session: `alma:${hiddenId}`, env: process.env })).toThrow()
    }
    const dataDirSearch = searchLocalSessions({
      query: 'alma data dir answer',
      agent: 'alma',
      env: { MAGPIE_ALMA_DATA_DIR: roots.almaDataDir } as NodeJS.ProcessEnv,
    })
    expect(dataDirSearch.hits.map((hit) => hit.session)).toEqual(['alma:thA'])
    expect(
      readLocalSession({
        session: 'alma:thA',
        env: { MAGPIE_ALMA_DATA_DIR: roots.almaDataDir } as NodeJS.ProcessEnv,
      }).turns.map((turn) => turn.text),
    ).toEqual(['alma data dir prompt', 'alma data dir answer'])
  })
  it('read_session 支持 find/from/max_chars/full 与错误边界', () => {
    const byFind = readLocalSession({
      session: 'claude-code:claude-sess-1',
      find: 'login timeout',
      env: process.env,
    })
    expect(byFind.start).toBe(0)
    expect(byFind.text).toContain('Session claude-code:claude-sess-1')
    expect(byFind.text).toContain('Fix the login timeout bug in gateway')
    expect(byFind.text).toContain('[tool Bash]')
    expect(byFind.text).toContain('Fixed by raising the timeout to 60s.')

    const fromTool = readLocalSession({
      session: 'claude-code:claude-sess-1',
      from: 1,
      env: process.env,
    })
    expect(fromTool.start).toBe(1)
    expect(fromTool.text).not.toContain('fix login timeout')
    expect(fromTool.text).toContain('I found the timeout')

    const foundLater = readLocalSession({
      session: 'claude-code:claude-sess-1',
      find: 'raising the timeout',
      env: process.env,
    })
    expect(foundLater.start).toBe(0)

    const paginated = readLocalSession({
      session: 'claude-code:claude-long',
      maxChars: 1000,
      env: process.env,
    })
    expect(paginated.nextFrom).toBeDefined()
    expect(paginated.text).toContain('more: call read_session')
    const next = readLocalSession({
      session: 'claude-code:claude-long',
      from: paginated.nextFrom,
      env: process.env,
    })
    expect(next.start).toBe(paginated.nextFrom)

    const cut = readLocalSession({ session: 'codex:codex-long', env: process.env })
    expect(cut.text).toContain('cut; call read_session with full=true')
    const full = readLocalSession({ session: 'codex:codex-long', full: true, env: process.env })
    expect(full.text).toContain('longword')
    expect(full.text).toContain('y'.repeat(9000))
    expect(full.text).not.toContain('(cut; call read_session')

    expect(() => readLocalSession({ session: 'bad', env: process.env })).toThrow(/agent:id/)
    expect(() => readLocalSession({ session: 'claude-code:missing', env: process.env })).toThrow(
      /no session/,
    )
    expect(() =>
      readLocalSession({ session: 'claude-code:claude-sess-1', from: 99, env: process.env }),
    ).toThrow(/past the end/)
  })

  it('GET 卡片、initialize 与 tools/list 同名对齐 Magpie', async () => {
    const card = await app.inject({ method: 'GET', url: '/mcp/magpie/sessions' })
    expect(card.statusCode).toBe(200)
    expect(card.json().name).toBe('ihui-magpie-sessions')
    expect(card.json().tools.map((t: { name: string }) => t.name)).toEqual([
      'search_sessions',
      'read_session',
    ])
    expect(card.headers['cache-control']).toBe('no-store')

    const init = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    })
    expect(init.statusCode).toBe(200)
    expect(init.json().result.serverInfo.name).toBe('ihui-magpie-sessions')
    expect(init.json().result.protocolVersion).toBe('2025-03-26')

    const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    const names = list.json().result.tools.map((t: { name: string }) => t.name)
    expect(names).toEqual(['search_sessions', 'read_session'])
    const searchTool = list.json().result.tools[0]
    expect(searchTool.inputSchema.required).toEqual(['query'])
    expect(searchTool.annotations.readOnlyHint).toBe(true)
  })

  it('tools/call search_sessions 与 read_session 返回正文并记调用流水', async () => {
    const search = await rpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'search_sessions', arguments: { query: 'timeout', agent: 'claude' } },
    })
    expect(search.statusCode).toBe(200)
    const searchResult = search.json().result
    expect(searchResult.isError).toBeUndefined()
    expect(searchResult.content[0].text).toContain('claude-code:claude-sess-1')
    expect(searchResult.structuredContent.total).toBe(1)
    expect(searchResult.structuredContent.hits[0].session).toBe('claude-code:claude-sess-1')

    const read = await rpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'read_session',
        arguments: { session: 'claude-code:claude-sess-1', find: 'tool result', max_chars: 2000 },
      },
    })
    const readResult = read.json().result
    expect(readResult.isError).toBeUndefined()
    expect(readResult.content[0].text).toContain('Session claude-code:claude-sess-1')
    expect(readResult.structuredContent.totalTurns).toBe(4)
    expect(readResult.structuredContent.turns.length).toBeGreaterThan(0)

    const badArgs = await rpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'search_sessions', arguments: {} },
    })
    expect(badArgs.json().result.isError).toBe(true)
    expect(badArgs.json().result.content[0].text).toContain('query is empty')

    const missing = await rpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'read_session', arguments: { session: 'claude-code:missing' } },
    })
    expect(missing.json().result.isError).toBe(true)
    expect(missing.json().result.content[0].text).toContain('no session')

    const unknownTool = await rpc({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'nope', arguments: {} },
    })
    expect(unknownTool.json().error.code).toBe(-32602)

    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(hoisted.recordCalls.length).toBeGreaterThanOrEqual(2)
    const successCall = hoisted.recordCalls.find((c) => c.status === 'success')
    expect(successCall?.model).toBe('mcp-tool-search_sessions')
    expect((successCall?.metadata as Record<string, unknown>)?.protocol).toBe('magpie-sessions-mcp')
    expect((successCall?.metadata as Record<string, unknown>)?.server).toBe('sessions')
  })

  it('来源门禁、缺 Key 与受限 Key 一律拒绝', async () => {
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/list' }
    const remote = await rpc(body, { remoteAddress: '203.0.113.9' })
    expect(remote.statusCode).toBe(403)
    expect(remote.json().code).toBe('local_only')

    const browser = await rpc(body, { headers: { origin: 'https://evil.example.test' } })
    expect(browser.statusCode).toBe(403)
    expect(browser.json().code).toBe('browser_forbidden')

    const referer = await rpc(body, { headers: { referer: 'https://evil.example.test/x' } })
    expect(referer.statusCode).toBe(403)
    expect(referer.json().code).toBe('browser_forbidden')

    const secFetch = await rpc(body, { headers: { 'sec-fetch-site': 'cross-site' } })
    expect(secFetch.statusCode).toBe(403)
    expect(secFetch.json().code).toBe('browser_forbidden')

    const rebind = await rpc(body, { headers: { host: 'gateway.example.test' } })
    expect(rebind.statusCode).toBe(403)
    expect(rebind.json().code).toBe('gateway_key_rebind')

    const getRemote = await app.inject({
      method: 'GET',
      url: '/mcp/magpie/sessions',
      remoteAddress: '203.0.113.9',
    })
    expect(getRemote.statusCode).toBe(403)

    hoisted.apiKeyContext = null
    const noKey = await app.inject({ method: 'GET', url: '/mcp/magpie/sessions' })
    expect(noKey.statusCode).toBe(401)

    hoisted.apiKeyContext = {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test_key',
      permissions: ['*'],
      allowedModels: [],
    }
    hoisted.fullAccessError = {
      statusCode: 403,
      code: 'restricted_key',
      message: '受限 Key 不能访问',
    }
    const restricted = await rpc(body)
    expect(restricted.statusCode).toBe(403)
    expect(restricted.json().code).toBe('restricted_key')
    expect(hoisted.recordCalls).toHaveLength(0)
  })
  it('支持 Antigravity CLI（agy）与 Antigravity 桌面端的 transcript_full.jsonl、摘要标题与工作目录、子代理过滤及 stable/Insiders 隔离', () => {
    expect(normalizeSessionAgent('agy')).toBe('agy')
    expect(normalizeSessionAgent('antigravity-cli')).toBe('agy')
    expect(() => parseTranscriptByAgent('agy', '', 'transcript.jsonl')).toThrow()
    expect(normalizeSessionAgent('antigravity')).toBe('antigravity')
    expect(normalizeSessionAgent('antigravity-app')).toBe('antigravity')
    expect(() => parseTranscriptByAgent('antigravity', '', 'conversation.db')).toThrow()

    const agyCwd = process.platform === 'win32' ? 'C:\\work\\agy' : '/work/agy'
    const agyFound = searchLocalSessions({
      query: 'read agy.txt',
      agent: 'agy',
      env: process.env,
    })
    expect(agyFound.hits).toHaveLength(1)
    expect(agyFound.hits[0]!.session).toBe('agy:agy-main')
    for (const skipped of [
      'private thinking',
      'SYSTEM_MESSAGE',
      'Agy stale final',
      'child agy secret prompt',
      'child agy answer',
    ]) {
      expect(searchLocalSessions({ query: skipped, agent: 'agy', env: process.env }).hits).toEqual(
        [],
      )
    }
    const agyMain = readLocalSession({ session: 'agy:agy-main', env: process.env })
    expect(agyMain.title).toBe('Agy named title')
    expect(agyMain.cwd).toBe(agyCwd)
    expect(agyMain.updatedAt).toBe('2026-10-25T09:49:00.074Z')
    expect(agyMain.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(agyMain.turns.map((turn) => turn.text)).toEqual([
      'read agy.txt',
      'I will read it.',
      '[tool read_file] {"Path":"/work/agy/a.txt"}',
      '[tool result] Showing lines 1-1 of 1\n1: hi',
      'Agy final answer rewritten.',
    ])
    expect(agyMain.turns[0]!.time).toBe('2026-10-25T09:46:59.000Z')
    expect(agyMain.turns[4]!.time).toBe('2026-10-25T09:48:56.000Z')

    const agyPreviewHit = searchLocalSessions({
      query: 'preview agy prompt',
      agent: 'agy',
      env: process.env,
    }).hits[0]!
    expect(agyPreviewHit.session).toBe('agy:agy-preview')
    const agyPreview = readLocalSession({ session: agyPreviewHit.session, env: process.env })
    expect(agyPreview.title).toBe('Preview agy title')
    expect(agyPreview.cwd).toBeUndefined()
    expect(agyPreview.updatedAt).toBe('2026-10-25T10:00:05.000Z')

    const agyNoRow = readLocalSession({
      session: searchLocalSessions({
        query: 'fallback agy question',
        agent: 'agy',
        env: process.env,
      }).hits[0]!.session,
      env: process.env,
    })
    expect(agyNoRow.title).toBe('fallback agy question')
    expect(agyNoRow.cwd).toBeUndefined()
    expect(agyNoRow.updatedAt).toBe('2026-10-25T10:05:01.000Z')

    expect(
      searchLocalSessions({ query: 'parent agy prompt', agent: 'agy', env: process.env }).hits[0]!
        .session,
    ).toBe('agy:agy-parent')
    expect(readLocalSession({ session: 'agy:agy-parent', env: process.env }).title).toBe(
      'Parent agy',
    )
    expect(readLocalSession({ session: 'agy:agy-orphan', env: process.env }).title).toBe(
      'Orphan agy',
    )
    expect(() => readLocalSession({ session: 'agy:agy-rowonly', env: process.env })).toThrow(
      'no session',
    )

    const agyAcpHit = searchLocalSessions({
      query: 'acp agy prompt',
      agent: 'agy',
      env: process.env,
    }).hits[0]!
    expect(agyAcpHit.session).toBe('agy:agy-acp-old')
    const agyAcp = readLocalSession({ session: agyAcpHit.session, env: process.env })
    expect(agyAcp.title).toBe('ACP old schema')
    expect(agyAcp.cwd).toBe(agyCwd)
    expect(agyAcp.updatedAt).toBe('2026-10-25T10:20:02.000Z')

    const agCwd = process.platform === 'win32' ? 'C:\\work\\site' : '/work/site'
    const agFound = searchLocalSessions({
      query: 'Fix antigravity login',
      agent: 'antigravity',
      env: process.env,
    })
    expect(agFound.hits).toHaveLength(1)
    expect(agFound.hits[0]!.session).toBe('antigravity:ag-stable')
    const agStable = readLocalSession({ session: 'antigravity:ag-stable', env: process.env })
    expect(agStable.title).toBe('Preview antigravity title')
    expect(agStable.cwd).toBe(agCwd)
    expect(agStable.updatedAt).toBe('2026-11-07T00:12:46.601Z')
    expect(agStable.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'assistant',
    ])
    expect(agStable.turns.map((turn) => turn.text)).toEqual([
      'Fix antigravity login',
      'Checking login.',
      '[tool read_file] {"Path":"/work/site/login.ts"}',
      '[tool result] 1: code',
      'Antigravity stable reply',
    ])

    expect(
      searchLocalSessions({
        query: 'Fix antigravity login',
        agent: 'antigravity',
        env: process.env,
      }).hits[0]!.session,
    ).toBe('antigravity:ag-stable')
    expect(
      searchLocalSessions({
        query: 'no row antigravity prompt',
        agent: 'antigravity',
        env: process.env,
      }).hits[0]!.session,
    ).toBe('antigravity:ag-norow')
    const agNoRow = readLocalSession({ session: 'antigravity:ag-norow', env: process.env })
    expect(agNoRow.title).toBe('no row antigravity prompt')
    expect(agNoRow.cwd).toBeUndefined()
    expect(agNoRow.updatedAt).toBe('2026-11-07T00:20:01.000Z')
    expect(() =>
      readLocalSession({ session: 'antigravity:ag-notranscript', env: process.env }),
    ).toThrow('no session')

    const insidersHit = searchLocalSessions({
      query: 'insiders antigravity prompt',
      agent: 'antigravity',
      env: process.env,
    }).hits[0]!
    expect(insidersHit.session).toBe('antigravity:insiders-ag-stable')
    const insiders = readLocalSession({ session: insidersHit.session, env: process.env })
    expect(insiders.title).toBe('Insiders antigravity')
    expect(insiders.cwd).toBeUndefined()
    expect(insiders.updatedAt).toBe('2026-11-07T00:30:05.000Z')
    expect(
      searchLocalSessions({
        query: 'insiders antigravity answer',
        agent: 'antigravity',
        env: process.env,
      }).hits.map((hit) => hit.session),
    ).toEqual(['antigravity:insiders-ag-stable'])
    expect(
      searchLocalSessions({
        query: 'Antigravity stable reply',
        agent: 'antigravity',
        env: process.env,
      }).hits.map((hit) => hit.session),
    ).toEqual(['antigravity:ag-stable'])
  })

  it('支持 Dim alpha dimcode.sqlite 的主分支正文、流式增量聚合、fork 前缀保留、成员与嵌套过滤及目录发现', () => {
    expect(normalizeSessionAgent('dim')).toBe('dim')
    expect(normalizeSessionAgent('dim-alpha')).toBe('dim')
    expect(normalizeSessionAgent('dim-code')).toBe('dim')
    expect(normalizeSessionAgent('dimcode')).toBe('dim')
    expect(() => parseTranscriptByAgent('dim', '', 'dimcode.sqlite')).toThrow()
    const found = searchLocalSessions({
      query: 'Shop answer stream',
      agent: 'dim',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual(['dim:ses_dim_fork', 'dim:ses_dim_shop'])
    const shopHit = found.hits.find((hit) => hit.session === 'dim:ses_dim_shop')!
    expect(shopHit.title).toBe('Dim Shop title')
    expect(shopHit.cwd).toBe('/work/dim/shop')

    const shop = readLocalSession({ session: 'dim:ses_dim_shop', env: process.env })
    expect(shop.title).toBe('Dim Shop title')
    expect(shop.cwd).toBe('/work/dim/shop')
    expect(shop.updatedAt).toBe('2026-12-23T01:00:02.200Z')
    expect(shop.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'tool',
      'tool',
      'tool',
      'tool',
      'user',
      'assistant',
    ])
    expect(shop.turns.map((turn) => turn.text)).toEqual([
      'Shop first prompt\n<dim-skilled>keep me</dim-skilled>',
      'Shop answer stream.',
      '[tool list_dir] {\n  "path": "."\n}',
      '[tool agent] {\n  "action": "spawn",\n  "task": "Count lines"\n}',
      '[tool noop] noop',
      '[tool result list_dir] main.go\nshop.go',
      '[tool result agent] counted 30 lines',
      '[tool result noop] [image]',
      'Legacy text prompt',
      'Second reply.',
    ])
    expect(shop.turns[0]!.time).toBe('2026-12-23T01:00:01.000Z')
    expect(shop.turns[1]!.time).toBe('2026-12-23T01:00:01.200Z')

    for (const skipped of [
      'hidden thinking',
      'Nested secret prompt',
      'Nested secret text',
      'Side branch prompt',
      'Member task prompt',
      'Member task answer',
      'duplicate result',
      'Use go list',
      'hidden report',
    ]) {
      expect(searchLocalSessions({ query: skipped, agent: 'dim', env: process.env }).hits).toEqual(
        [],
      )
    }
    expect(
      searchLocalSessions({ query: 'keep me', agent: 'dim', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dim:ses_dim_fork', 'dim:ses_dim_shop'])
    expect(
      searchLocalSessions({ query: 'Legacy text prompt', agent: 'dim', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dim:ses_dim_shop'])
    expect(
      searchLocalSessions({ query: 'Shop first prompt', agent: 'dim', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dim:ses_dim_fork', 'dim:ses_dim_shop'])

    const fork = readLocalSession({ session: 'dim:ses_dim_fork', env: process.env })
    expect(fork.title).toBe('Fork own prompt')
    expect(fork.cwd).toBe('/work/dim/fork')
    expect(fork.updatedAt).toBe('2026-12-23T01:00:04.200Z')
    expect(fork.turns.map((turn) => turn.role)).toEqual([
      ...shop.turns.slice(0, 8).map((turn) => turn.role),
      'user',
      'assistant',
    ])
    expect(fork.turns.map((turn) => turn.text)).toEqual([
      ...shop.turns.slice(0, 8).map((turn) => turn.text),
      'Fork own prompt',
      'Fork own answer.',
    ])
    expect(
      searchLocalSessions({ query: 'Fork own answer', agent: 'dim', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dim:ses_dim_fork'])

    const legacy = readLocalSession({ session: 'dim:ses_dim_legacy', env: process.env })
    expect(legacy.title).toBe('Legacy preview')
    expect(legacy.cwd).toBe('/work/dim/legacy')
    expect(legacy.updatedAt).toBe('2026-12-23T01:00:05.200Z')
    expect(legacy.turns.map((turn) => turn.text)).toEqual([
      'Legacy-only prompt',
      'Legacy-only answer.',
    ])
    expect(
      searchLocalSessions({ query: 'Legacy-only prompt', agent: 'dim', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dim:ses_dim_legacy'])

    expect(() => readLocalSession({ session: 'dim:ses_dim_member', env: process.env })).toThrow(
      'no session',
    )
    expect(() => readLocalSession({ session: 'dim:ses_dim_idle', env: process.env })).toThrow(
      'no session',
    )

    const limited = searchLocalSessions({
      query: 'prompt',
      agent: 'dim',
      env: process.env,
      maxFilesPerAgent: 1,
    })
    expect(limited.truncated).toBe(true)
    expect(limited.hits[0]!.session).toBe('dim:ses_dim_legacy')

    const bad = searchLocalSessions({
      query: 'Shop answer stream',
      agent: 'dim',
      env: process.env,
      roots: { dim: [path.join(root, 'dim-bad.sqlite')] },
    })
    expect(bad.hits).toEqual([])
    expect(bad.scanned).toBe(0)
  })

  it('支持 DeepSeek Harness（dsh）的 JSONL / 多帧 zstd 正文、工具配对去重、fork/seed 标题回退、目录优先级与截断', () => {
    expect(normalizeSessionAgent('dsh')).toBe('dsh')
    expect(normalizeSessionAgent('dsh-cli')).toBe('dsh')
    expect(normalizeSessionAgent('deepseek-harness')).toBe('dsh')
    expect(normalizeSessionAgent('deepseekharness')).toBe('dsh')
    expect(() => parseTranscriptByAgent('dsh', '', 'session.jsonl')).toThrow()

    const found = searchLocalSessions({
      query: 'prompt',
      agent: 'dsh',
      env: process.env,
    })
    expect(found.hits.map((hit) => hit.session)).toEqual([
      'dsh:dsh-v2-fork',
      'dsh:dsh-fork',
      'dsh:dsh-main',
    ])
    const mainHit = found.hits.find((hit) => hit.session === 'dsh:dsh-main')!
    expect(mainHit.title).toBe('DSH Main title')
    expect(mainHit.cwd).toBe('/work/dsh/main')

    const main = readLocalSession({ session: 'dsh:dsh-main', env: process.env })
    expect(main.title).toBe('DSH Main title')
    expect(main.cwd).toBe('/work/dsh/main')
    expect(main.updatedAt).toBe('2026-12-23T02:00:09.000Z')
    expect(main.turns.map((turn) => turn.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'tool',
      'tool',
      'tool',
      'user',
      'assistant',
    ])
    expect(main.turns.map((turn) => turn.text)).toEqual([
      'Main alpha prompt',
      'Main answer stream.\n[image]',
      '[tool bash] {\n  "cmd": "ls -la",\n  "nested": {\n    "a": 1\n  }\n}',
      '[tool result bash] file-a\nfile-b',
      '[tool noop] noop',
      '[tool result noop] noop done',
      'Second question',
      'Second answer.',
    ])
    expect(main.turns[0]!.time).toBe('2026-12-23T02:00:01.000Z')
    expect(main.turns[7]!.time).toBe('2026-12-23T02:00:08.000Z')

    for (const absent of [
      'Hidden skill prompt',
      'only thinking',
      'stream chunk without type',
      'Old generation prompt',
      'Subagent secret prompt',
    ]) {
      const result = searchLocalSessions({ query: absent, agent: 'dsh', env: process.env })
      expect(result.hits.map((hit) => hit.session)).toEqual([])
    }

    const fork = readLocalSession({ session: 'dsh:dsh-fork', env: process.env })
    expect(fork.title).toBe('Fork own prompt')
    expect(fork.cwd).toBe('/work/dsh/fork')
    expect(fork.updatedAt).toBe('2026-12-23T02:10:04.000Z')
    expect(fork.turns.map((turn) => turn.text)).toEqual([
      'Seeded old prompt',
      'Seeded old answer',
      'Fork own prompt',
      'Fork own answer',
    ])
    expect(
      searchLocalSessions({ query: 'Seeded old prompt', agent: 'dsh', env: process.env }).hits.map(
        (hit) => hit.session,
      ),
    ).toEqual(['dsh:dsh-fork'])

    const v2Fork = readLocalSession({ session: 'dsh:dsh-v2-fork', env: process.env })
    expect(v2Fork.title).toBe('v2 own prompt')
    expect(v2Fork.cwd).toBe('/work/dsh/v2-fork')
    expect(v2Fork.updatedAt).toBe('2026-12-23T02:20:04.000Z')
    expect(v2Fork.turns.map((turn) => turn.text)).toEqual([
      'v2 seeded prompt',
      'v2 seeded answer',
      'v2 own prompt',
      'v2 own answer',
    ])

    expect(() => readLocalSession({ session: 'dsh:dsh-sub', env: process.env })).toThrow(
      'no session',
    )
    expect(() => readLocalSession({ session: 'dsh:dsh-bad', env: process.env })).toThrow(
      'no session',
    )
    expect(() => readLocalSession({ session: 'dsh:dsh-empty', env: process.env })).toThrow(
      'no session',
    )

    const limited = searchLocalSessions({
      query: 'prompt',
      agent: 'dsh',
      env: process.env,
      maxFilesPerAgent: 1,
    })
    expect(limited.truncated).toBe(true)
    expect(limited.hits).toHaveLength(1)

    const discoveryRoot = path.join(root, 'dsh-discovery')
    const userHome = path.join(discoveryRoot, 'user')
    const appData = path.join(discoveryRoot, 'appdata')
    const nextHome = path.join(discoveryRoot, 'next-home')
    const stateHome = path.join(discoveryRoot, 'state-home')
    const envHome = path.join(discoveryRoot, 'env-home')
    const defaultHome = path.join(userHome, '.dsh')
    const writeDiscovery = (homeDir: string, id: string, marker: string) => {
      const dirPath = path.join(homeDir, 'sessions', 'proj', id)
      mkdirSync(dirPath, { recursive: true })
      writeFileSync(
        path.join(dirPath, 'session.jsonl'),
        jsonl(
          {
            type: 'session',
            version: 2,
            id,
            cwd: `/work/${id}`,
            createdAt: Date.parse('2026-12-23T03:00:00.000Z'),
          },
          {
            type: 'user/message',
            seq: 0,
            time: Date.parse('2026-12-23T03:00:01.000Z'),
            data: { source: { kind: 'user' }, content: [{ type: 'text', text: marker }] },
          },
        ),
      )
    }
    writeDiscovery(nextHome, 'dsh-next', 'next home marker')
    writeDiscovery(stateHome, 'dsh-state', 'state home marker')
    writeDiscovery(envHome, 'dsh-env', 'env home marker')
    writeDiscovery(defaultHome, 'dsh-default', 'default home marker')
    const nextLocPath = path.join(appData, 'DSH NEXT', 'home', 'desktop-next-location.json')
    mkdirSync(path.dirname(nextLocPath), { recursive: true })
    writeFileSync(nextLocPath, JSON.stringify({ home: nextHome }))
    const statePath = path.join(appData, 'DSH Desktop', 'data-directory', 'state.json')
    mkdirSync(path.dirname(statePath), { recursive: true })
    writeFileSync(statePath, JSON.stringify({ version: 1, activeHome: stateHome }))
    const discoveryEnv = {
      ...process.env,
      DSH_HOME: '   ',
      USERPROFILE: userHome,
      HOME: userHome,
      APPDATA: appData,
      XDG_CONFIG_HOME: appData,
      DSH_DESKTOP_NEXT_HOME: envHome,
    } as NodeJS.ProcessEnv
    expect(
      searchLocalSessions({ query: 'next home marker', agent: 'dsh', env: discoveryEnv }).hits[0]!
        .session,
    ).toBe('dsh:dsh-next')
    rmSync(nextLocPath)
    expect(
      searchLocalSessions({ query: 'state home marker', agent: 'dsh', env: discoveryEnv }).hits[0]!
        .session,
    ).toBe('dsh:dsh-state')
    writeFileSync(statePath, JSON.stringify({ version: 2, activeHome: stateHome }))
    expect(
      searchLocalSessions({ query: 'env home marker', agent: 'dsh', env: discoveryEnv }).hits[0]!
        .session,
    ).toBe('dsh:dsh-env')
    const fallbackEnv = { ...discoveryEnv, DSH_DESKTOP_NEXT_HOME: '' } as NodeJS.ProcessEnv
    expect(
      searchLocalSessions({ query: 'default home marker', agent: 'dsh', env: fallbackEnv }).hits[0]!
        .session,
    ).toBe('dsh:dsh-default')
  })

  it('支持 Raft（slock agents 内嵌 Pi 会话）的 .pi-sessions / .builtin-sessions 发现、正文读取、目录边界与截断', () => {
    expect(normalizeSessionAgent('raft')).toBe('raft')
    expect(normalizeSessionAgent('raft-computer')).toBe('raft')
    const direct = parseTranscriptByAgent(
      'raft',
      jsonl(
        { type: 'session', id: 'raft-direct', cwd: '/work/raft/direct' },
        {
          type: 'message',
          timestamp: '2026-12-23T03:50:01.000Z',
          message: { role: 'user', content: [{ type: 'text', text: 'Direct raft prompt' }] },
        },
      ),
      '/tmp/raft-direct.jsonl',
    )
    expect(direct.agent).toBe('raft')
    expect(direct.title).toBe('Direct raft prompt')
    expect(direct.cwd).toBe('/work/raft/direct')

    const found = searchLocalSessions({ query: 'Raft', agent: 'raft', env: process.env })
    expect(found.hits.map((hit) => hit.session)).toEqual(['raft:raft-builtin', 'raft:raft-pi'])
    const piHit = searchLocalSessions({
      query: 'Raft pi question',
      agent: 'raft',
      env: process.env,
    }).hits[0]!
    expect(piHit.session).toBe('raft:raft-pi')
    expect(piHit.title).toBe('Raft pi question')

    const pi = readLocalSession({ session: 'raft:raft-pi', env: process.env })
    expect(pi.title).toBe('Raft pi question')
    expect(pi.cwd).toBe('/work/raft/pi')
    expect(pi.updatedAt).toBe('2026-12-23T04:00:02.000Z')
    expect(pi.turns.map((turn) => turn.role)).toEqual(['user', 'assistant'])
    expect(pi.turns.map((turn) => turn.text)).toEqual(['Raft pi question', 'Raft pi answer'])
    expect(pi.turns[0]!.time).toBe('2026-12-23T04:00:01.000Z')

    const builtin = readLocalSession({ session: 'raft:raft-builtin', env: process.env })
    expect(builtin.title).toBe('Raft builtin question')
    expect(builtin.cwd).toBe('/work/raft/builtin')
    expect(builtin.updatedAt).toBe('2026-12-23T04:10:02.000Z')
    expect(builtin.turns.map((turn) => turn.text)).toEqual([
      'Raft builtin question',
      'Raft builtin answer',
    ])

    for (const absent of ['Handoff not session', 'Other folder not session']) {
      const result = searchLocalSessions({ query: absent, agent: 'raft', env: process.env })
      expect(result.hits.map((hit) => hit.session)).toEqual([])
    }
    expect(() => readLocalSession({ session: 'raft:raft-handoff', env: process.env })).toThrow(
      'no session',
    )
    expect(() => readLocalSession({ session: 'raft:raft-other', env: process.env })).toThrow(
      'no session',
    )

    const alternate = searchLocalSessions({
      query: 'Alternate root raft question',
      agent: 'raft',
      env: process.env,
      roots: { raft: [path.join(root, 'raft-alt-root')] },
    })
    expect(alternate.hits.map((hit) => hit.session)).toEqual(['raft:raft-alt'])

    const limited = searchLocalSessions({
      query: 'Raft',
      agent: 'raft',
      env: process.env,
      maxFilesPerAgent: 1,
    })
    expect(limited.truncated).toBe(true)
    expect(limited.hits).toHaveLength(1)
  })
})

describe('dsh zstd 解压边界', () => {
  const decompress = sessionContentTest.decompressZstdFrames

  it('合法多帧正常拼接，超限帧与超总上限直接丢弃', () => {
    const frameA = zstdCompressSync(Buffer.from('{"type":"user/message"}\n'))
    const frameB = zstdCompressSync(Buffer.from('{"type":"assistant/message"}\n'))
    expect(decompress(Buffer.concat([frameA, frameB])).toString('utf8')).toBe(
      '{"type":"user/message"}\n{"type":"assistant/message"}\n',
    )

    const singleTooLarge = zstdCompressSync(Buffer.alloc(32 * 1024 * 1024 + 1, 0x61))
    expect(singleTooLarge.length).toBeLessThan(32 * 1024 * 1024)
    expect(decompress(singleTooLarge)).toHaveLength(0)

    const halfA = zstdCompressSync(Buffer.alloc(17 * 1024 * 1024, 0x61))
    const halfB = zstdCompressSync(Buffer.alloc(17 * 1024 * 1024, 0x62))
    expect(decompress(Buffer.concat([halfA, halfB]))).toHaveLength(0)
  })

  it('帧数超过上限直接丢弃，避免空帧放大 CPU', () => {
    const tiny = zstdCompressSync(Buffer.from('a'))
    const manyFrames = Buffer.concat(Array.from({ length: 4097 }, () => tiny))
    expect(decompress(manyFrames)).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
