// 公开 API 冷回源超时必须覆盖 AI 入口排队窗口：否则 AI 重启期间 /api/llm/models 缓存过期会在排队成功前提前 502。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const readText = (rel) => readFileSync(join(ROOT, rel), 'utf8')

test('公开 API 缓存冷回源超时覆盖 AI 入口 90 秒排队窗口', () => {
  const edge = readText('deploy/win/ihui-local-edge.mjs')
  const edgeMatch = edge.match(/const PUBLIC_API_UPSTREAM_TIMEOUT_MS = (\d+)/)
  assert.ok(edgeMatch, '缺少 PUBLIC_API_UPSTREAM_TIMEOUT_MS 常量')
  const edgeTimeoutMs = Number(edgeMatch[1])

  const aiFront = readText('deploy/win/ihui-ai-front.mjs')
  const aiMatch = aiFront.match(/IHUI_AI_FRONT_RETRY_WINDOW_MS \?\? (\d+)/)
  assert.ok(aiMatch, '缺少 AI 入口默认排队窗口')
  const aiQueueMs = Number(aiMatch[1])

  assert.ok(edgeTimeoutMs > aiQueueMs, `冷回源超时 ${edgeTimeoutMs}ms 必须大于 AI 排队窗口 ${aiQueueMs}ms`)
  assert.ok(edgeTimeoutMs < 100000, `冷回源超时 ${edgeTimeoutMs}ms 必须低于 Cloudflare 100s 上限`)

  const start = edge.indexOf('function requestApiEntry(')
  const end = edge.indexOf('function storeApiEntry(', start)
  assert.ok(start >= 0 && end > start, '未定位到 requestApiEntry')
  const fn = edge.slice(start, end)
  assert.ok(fn.includes('timeout: PUBLIC_API_UPSTREAM_TIMEOUT_MS'), 'requestApiEntry 必须使用统一冷回源超时')
  assert.ok(!fn.includes('timeout: 30000'), 'requestApiEntry 不得退回 30s 超时')
})