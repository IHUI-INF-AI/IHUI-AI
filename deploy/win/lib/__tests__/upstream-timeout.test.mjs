// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS,
  DEFAULT_UPSTREAM_TIMEOUT_MS,
  upstreamTimeoutMsFor,
} from '../upstream-timeout.mjs'

test('普通接口保持默认 8s 响应超时', () => {
  assert.equal(upstreamTimeoutMsFor('/api/auth/me'), DEFAULT_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/health/overview?days=30'), 8000)
  assert.equal(upstreamTimeoutMsFor('/api/health/chatty'), 8000)
})

test('健康问答长请求放宽到 180s(含查询串与绝对 URL)', () => {
  assert.equal(upstreamTimeoutMsFor('/api/health/chat'), DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/health/chat?fresh=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('https://fast.aizhs.top:8443/api/health/chat?x=1'), 180000)
})

test('总管对话流式与全部 /api/master/chat/* 子路径放宽到 180s,避免首字超过 8s 被截成 504', () => {
  assert.equal(upstreamTimeoutMsFor('/api/master/chat/stream'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/chat/stream?fresh=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/chat/abc-123/chat/stream'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/agents/abc-123/chat/stream'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry?x=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry/extra'), 8000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry?x=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/runs/abc-123/retry/extra'), 8000)
  // Next rewrite `/api/master/chat/:path*` 把 history 等全部子路径都直转 AI 8803,
  // 后端重启排队时必须与其他 AI 路径一样等待，不能 16s 截成 504。
  assert.equal(upstreamTimeoutMsFor('/api/master/chat/history'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/master/chat/stream/extra'), 180000)
})

test('AI 资讯全量采集放宽到 180s:46 源串行抓取约 60s,8s 默认超时曾把管理端按钮截成 504', () => {
  assert.equal(upstreamTimeoutMsFor('/api/ai-feed/collect'), DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/ai-feed/collect?force=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/ai-feed/collect-extra'), DEFAULT_UPSTREAM_TIMEOUT_MS)
})

test('超时值可由部署环境覆盖,且只影响登记路径', () => {
  const opts = { defaultTimeoutMs: 9000, longTimeoutMs: 240000 }
  assert.equal(upstreamTimeoutMsFor('/api/health/chat', opts), 240000)
  assert.equal(upstreamTimeoutMsFor('/api/health/reports', opts), 9000)
})

test('办公 AI 长耗时接口放宽到 180s,避免模型正常生成时被默认 8s 截成 504', () => {
  for (const p of [
    '/api/office/slides',
    '/api/office/sheet-insights',
    '/api/office/speaker-notes',
    '/api/office/slide-rewrite',
    '/api/office/minutes/docx',
    '/api/office/transform',
    '/api/office/formula',
    '/api/office/revise',
    '/api/office/analyze',
  ]) {
    assert.equal(upstreamTimeoutMsFor(p), DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS, p)
  }
  assert.equal(upstreamTimeoutMsFor('/api/office/slideshow'), DEFAULT_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/offices'), DEFAULT_UPSTREAM_TIMEOUT_MS)
})

test('Office 文档转换预览放宽到 180s,避免 LibreOffice 转换超过 8s 被路由截成 504', () => {
  assert.equal(upstreamTimeoutMsFor('/api/office/preview'), DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/office/preview?x=1'), 180000)
  assert.equal(upstreamTimeoutMsFor('/api/office/preview-extra'), DEFAULT_UPSTREAM_TIMEOUT_MS)
})

test('AI 服务代理路径首字节放宽到 180s,避免后端重启排队时被路由 8s/16s 截成 504', () => {
  for (const p of [
    '/api/llm/models?probe=1',
    '/api/llm/chat/completions',
    '/api/mcp-official/tools',
    '/api/master/chat/history',
    '/api/ai-skills',
    '/api/ai-skills/demo/invoke',
    '/api/agents/execute/stream',
    '/api/forge/health',
    '/api/media/demo.mp4',
    '/api/artifacts/f/demo',
    '/.well-known/agent.json',
    '/api/timeline',
    '/api/chat/cost-estimate',
  ]) {
    assert.equal(upstreamTimeoutMsFor(p), DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS, p)
  }
  assert.equal(upstreamTimeoutMsFor('/api/ai-skills-extra'), DEFAULT_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/timeline/extra'), DEFAULT_UPSTREAM_TIMEOUT_MS)
  assert.equal(upstreamTimeoutMsFor('/api/llmish'), DEFAULT_UPSTREAM_TIMEOUT_MS)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
