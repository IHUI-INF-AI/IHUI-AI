// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getMagpieLocalSessionPollerStatus,
  resetMagpieLocalSessionPollerForTest,
  startMagpieLocalSessionPoller,
  stopMagpieLocalSessionPoller,
} from '../src/services/relay-magpie-local-session-poller.js'
import {
  collectLocalSessionUsage,
  resetLocalSessionFileCacheForTest,
  type CollectLocalSessionsResult,
} from '../src/services/relay-magpie-local-sessions.js'

const CLAUDE_LINE = `${JSON.stringify({
  type: 'assistant',
  uuid: 'assistant-poll-1',
  timestamp: '2026-12-22T02:00:00.000Z',
  message: {
    id: 'msg_poll_1',
    model: 'claude-sonnet-4-6',
    usage: { input_tokens: 11, output_tokens: 7, cache_read_input_tokens: 2 },
  },
})}\n`

const dirs: string[] = []
afterEach(() => {
  stopMagpieLocalSessionPoller()
  resetMagpieLocalSessionPollerForTest()
  resetLocalSessionFileCacheForTest()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-poll-'))
  dirs.push(dir)
  const claudeRoot = join(dir, 'claude')
  mkdirSync(join(claudeRoot, 'proj'), { recursive: true })
  const file = join(claudeRoot, 'proj', 'session.jsonl')
  writeFileSync(file, CLAUDE_LINE)
  const directFile = join(dir, 'direct-usage.jsonl')
  const env = {
    RELAY_MAGPIE_DIRECT_USAGE_FILE: directFile,
  } as NodeJS.ProcessEnv
  const collect = {
    env,
    roots: { 'claude-code': [claudeRoot], codex: [], pi: [], 'oh-my-pi': [], 'gemini-cli': [] },
    opencodeDbPaths: [],
    opencodeLegacyDirs: [],
  }
  return { dir, claudeRoot, file, directFile, env, collect }
}

describe('Magpie 本地会话用量常驻轮询（第 205 批）', () => {
  it('skipUnchanged：首轮读取、未变化跳过、追加新内容后只重读变化文件', () => {
    resetLocalSessionFileCacheForTest()
    const { collect, directFile, file } = setup()
    const first = collectLocalSessionUsage({ ...collect, skipUnchanged: true })
    expect(first).toMatchObject({ scannedFiles: 1, added: 1, unchanged: 0 })
    const second = collectLocalSessionUsage({ ...collect, skipUnchanged: true })
    expect(second).toMatchObject({ scannedFiles: 0, added: 0, unchanged: 1 })
    expect(second.writtenTo).toBeNull()
    expect(directFile).toContain('direct-usage.jsonl')
    const updatedLine = `${JSON.stringify({
      type: 'assistant',
      uuid: 'assistant-poll-2',
      timestamp: '2026-12-22T02:01:00.000Z',
      message: {
        id: 'msg_poll_2',
        model: 'claude-sonnet-4-6',
        usage: { input_tokens: 5, output_tokens: 3 },
      },
    })}\n`
    writeFileSync(file, `${CLAUDE_LINE}${updatedLine}`)
    const third = collectLocalSessionUsage({ ...collect, skipUnchanged: true })
    expect(third).toMatchObject({ scannedFiles: 1, added: 1, skipped: 1, unchanged: 0 })
  })

  it('常驻轮询每轮更新状态，默认 2 秒间隔，ENABLE_MAGPIE_LOCAL_SESSION_POLLER=false 不启动', async () => {
    resetLocalSessionFileCacheForTest()
    resetMagpieLocalSessionPollerForTest()
    const { collect, env } = setup()
    const defaultStart = startMagpieLocalSessionPoller({ collect })
    expect(defaultStart.intervalMs).toBe(2000)
    expect(defaultStart.enabled).toBe(true)
    stopMagpieLocalSessionPoller()
    const disabled = startMagpieLocalSessionPoller({
      intervalMs: 20,
      collect: { ...collect, env: { ...env, ENABLE_MAGPIE_LOCAL_SESSION_POLLER: 'false' } },
    })
    expect(disabled.enabled).toBe(false)
    expect(disabled.runs).toBe(0)

    const results: CollectLocalSessionsResult[] = []
    const started = startMagpieLocalSessionPoller({
      intervalMs: 20,
      collect,
      onResult: (r) => {
        results.push(r)
        stopMagpieLocalSessionPoller()
      },
    })
    expect(started.enabled).toBe(true)
    expect(started.intervalMs).toBe(20)
    await vi.waitFor(() => {
      expect(results.length).toBeGreaterThanOrEqual(1)
      expect(results[0]?.added).toBe(1)
    })
    const status = getMagpieLocalSessionPollerStatus()
    expect(status.runs).toBe(1)
    expect(status.totalAdded).toBe(1)
    expect(status.lastError).toBeNull()
    expect(status.lastAdded).toBe(1)
    expect(status.enabled).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
