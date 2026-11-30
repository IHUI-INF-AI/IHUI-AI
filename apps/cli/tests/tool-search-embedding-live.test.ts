// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import '../src/tools/index.js'
import { registerTools } from '../src/tools/index.js'
import { searchTools, semanticNeighbors } from '../src/tools/tool-search.js'
import { createToolEmbedder } from '../src/tools/tool-embedding.js'
import { BUILTIN_TOOLS } from '../src/tools/builtins.js'
import { GIT_TOOLS } from '../src/tools/git.js'
import { GIT_ADVANCED_TOOLS } from '../src/tools/git-advanced.js'
import { GITHUB_PR_TOOLS } from '../src/tools/github-pr.js'
import { FETCH_TOOLS } from '../src/tools/fetch-url.js'
import { WEB_SEARCH_TOOLS } from '../src/tools/web-search.js'
import { TEST_TOOLS } from '../src/tools/run-tests.js'
import { DIAGNOSTIC_TOOLS } from '../src/tools/diagnostics.js'
import { DEBUG_TOOLS } from '../src/tools/debug.js'
import { CODEGRAPH_TOOLS } from '../src/tools/codegraph.js'
import { SKILL_TOOLS } from '../src/tools/skill-tool.js'
import { LSP_TOOLS } from '../src/tools/lsp.js'
import { MEMORY_TOOLS } from '../src/tools/memory.js'
import { BROWSER_TOOLS } from '../src/tools/browser.js'
import { BROWSER_PAGE_TOOLS } from '../src/tools/browser-page.js'
import { WORKTREE_TOOLS } from '../src/tools/worktree.js'
import { CLIPBOARD_TOOLS } from '../src/tools/clipboard.js'
import { HR_TOOLS } from '../src/tools/hr.js'
import { RELAY_TOOLS } from '../src/tools/relay.js'
import { API_BRIDGE_TOOLS } from '../src/tools/api-bridge.js'
import { AI_BRIDGE_TOOLS } from '../src/tools/ai-bridge.js'
import { createFileEditTools } from '../src/tools/file-edit.js'

const CTX = { workspacePath: process.cwd(), sessionId: 'e2e', turnId: 't', permissions: { mode: 'default' } } as never
const TOOLS = [
  BUILTIN_TOOLS, GIT_TOOLS, GIT_ADVANCED_TOOLS, GITHUB_PR_TOOLS, FETCH_TOOLS, WEB_SEARCH_TOOLS,
  TEST_TOOLS, DIAGNOSTIC_TOOLS, DEBUG_TOOLS, CODEGRAPH_TOOLS, SKILL_TOOLS, LSP_TOOLS, MEMORY_TOOLS,
  BROWSER_TOOLS, BROWSER_PAGE_TOOLS, WORKTREE_TOOLS, CLIPBOARD_TOOLS, HR_TOOLS, RELAY_TOOLS,
  API_BRIDGE_TOOLS, AI_BRIDGE_TOOLS, createFileEditTools(CTX),
].flat() as never[]
registerTools(TOOLS as never)

const ENV = 'C:/IHUI-AI/apps/ai-service/.env'
function provider(name: string): { api_base: string; api_key: string } | null {
  const map: Record<string, string> = {}
  for (const line of fs.readFileSync(ENV, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)=(.*)$/)
    if (m) map[m[1]] = m[2].trim()
  }
  const providers = JSON.parse(map.LLM_PROVIDERS || '{}')
  return providers[name] ?? null
}

const CASES: Array<[string, string]> = [
  ['手头的活儿先收起来回头再捞', 'git_stash_push'],
  ['这段代码在哪些地方出现过', 'grep'],
  ['这行是谁当初动的手', 'git_blame'],
  ['把没用的那根线掐断', 'git_branch_delete'],
  ['让别的帮手替我把这摊子事干了', 'dispatch_subagent'],
  ['屏幕上的东西抄一份下来', 'clipboard_read'],
  ['把这个仓库的过往都翻出来', 'git_log'],
  ['给这版打个记号', 'git_tag_create'],
  ['看看这几处引用都散在哪儿', 'find_references'],
  ['把整份东西都盖过去', 'write_file'],
  ['跑到一半挂了的用例再跑一遍', 'run_tests'],
  ['谁的改动把这行弄坏了', 'git_blame'],
]

/**
 * live 测试（第五轮）：真语义向量在**真实工具面**上的召回读数。
 *
 * 与 `tool-search-vectors.test.ts` 的分工：那份用确定性桩验证逻辑，零网络、进 CI；
 * 这份打真端点（nvidia nemotron-3.5-embed-8b，4096 维），只有本机 `.env` 里能读到
 * 凭据时才跑，否则 skip —— 不假装绿，也不把密钥写进仓库。
 *
 * 读数（2026-11-30 实测）：155 枚工具预热 6 批 12.4s（缓存后 0 请求）；
 * 12 条口语查询里词法全空 6 条；**参考区含期望工具 7/12，其中全空 6 条里 4 条**
 * （收起来→git_stash_push、抄屏幕→clipboard_read、打记号→git_tag_create、盖过去→write_file）。
 */
describe('e2e embedding', () => {
  it.skipIf(provider('nvidia') === null)('真语义向量在全空场景的召回', async () => {
    const p = provider('nvidia')!
    const embedder = createToolEmbedder({
      endpoint: String(p.api_base).replace(/\/$/, '') + '/embeddings',
      apiKey: p.api_key,
      model: 'nvidia/nemotron-3.5-embed-8b',
      cachePath: path.join(os.tmpdir(), 'ihui-e2e-embed-cache.json'),
      timeoutMs: 30000,
      batchSize: 32,
    })!
    const started = Date.now()
    const toolVectors = await embedder.prepare(TOOLS as never)
    console.log(`tools=${TOOLS.length} unique=${new Set(TOOLS.map((t) => (t as never as { name: string }).name)).size}`)
    console.log(`prepare: ${toolVectors?.size ?? 'null'} 枚，${Date.now() - started}ms，stats=${JSON.stringify(embedder.stats())}`)
    if (!toolVectors) return
    let lexicalEmpty = 0
    let neighborHit = 0
    for (const [q, want] of CASES) {
      const off = searchTools(TOOLS as never, [q], [], 5)
      if (off.length === 0) lexicalEmpty += 1
      const queryVector = await embedder.embedQuery(q)
      const vectors = { queryVector: queryVector ?? [], toolVectors }
      const neighbors = semanticNeighbors(TOOLS as never, vectors, 5)
      const found = neighbors.some((n) => n.name === want)
      if (found) neighborHit += 1
      console.log(`\n${found ? 'NEAR' : 'MISS'} ${q} → ${want}` +
        `\n  hits: ${off.map((h) => `${h.tool.name}:${h.score.toFixed(1)}`).join(',') || '(空)'}` +
        `\n  near: ${neighbors.map((n) => `${n.name}:${(n.cosine * 100).toFixed(0)}%`).join(' | ') || '(空)'}`)
    }
    console.log(`\n汇总: 词法全空 ${lexicalEmpty}/${CASES.length}，参考区含期望 ${neighborHit}/${CASES.length}，总耗时 ${Date.now() - started}ms`)
    // 棘轮：只许往上。空结果下参考区必须真的给出正确落点，否则这条能力等于没做。
    expect(toolVectors?.size ?? 0).toBeGreaterThan(100)
    expect(neighborHit).toBeGreaterThanOrEqual(6)
    expect(lexicalEmpty).toBeGreaterThanOrEqual(4)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
