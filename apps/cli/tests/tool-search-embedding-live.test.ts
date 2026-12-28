// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import '../src/tools/index.js'
import { listTools, registerTools } from '../src/tools/index.js'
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
import { createSubagentTool, createSpawnParallelTool, createSubagentMessageTool } from '../src/tools/subagent.js'

const CTX = { workspacePath: process.cwd(), sessionId: 'e2e', turnId: 't', permissions: { mode: 'default' } } as never
const TOOL_SOURCES = [
  BUILTIN_TOOLS, GIT_TOOLS, GIT_ADVANCED_TOOLS, GITHUB_PR_TOOLS, FETCH_TOOLS, WEB_SEARCH_TOOLS,
  TEST_TOOLS, DIAGNOSTIC_TOOLS, DEBUG_TOOLS, CODEGRAPH_TOOLS, SKILL_TOOLS, LSP_TOOLS, MEMORY_TOOLS,
  BROWSER_TOOLS, BROWSER_PAGE_TOOLS, WORKTREE_TOOLS, CLIPBOARD_TOOLS, HR_TOOLS, RELAY_TOOLS,
  API_BRIDGE_TOOLS, AI_BRIDGE_TOOLS, createFileEditTools(CTX),
  // 2026-12-01 补：子代理三枚是**工厂工具**，此前不在本清单 ⇒ 向量表里根本没有它们，
  // 于是"dispatch_subagent"两条用例 cos=0.000 被读成"模型弱"，其实是测试自己没把工具放进来。
  createSubagentTool({} as never), createSpawnParallelTool({} as never), createSubagentMessageTool(),
].flat() as never[]
registerTools(TOOL_SOURCES as never)
/** 用**注册表现值**而不是上面那份源数组：源数组含 27 个同名重复（185 元素 / 158 唯一），
 *  拿重复数组跑检索会让重复项各占一个 top_k 名额，读数偏。 */
const TOOLS = listTools()

// 只在有真凭据的开发机跑 live 读数；CI/干净机没有 apps/ai-service/.env 时按 skip 处理，
// 不能因为文件不存在就让整个测试文件在收集期失败（那会把“未配置”误报成回归）。
function aiServiceEnvFile(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'apps/ai-service/.env'),
    path.resolve(process.cwd(), '../ai-service/.env'),
  ]
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null
}
const ENV = aiServiceEnvFile()
function provider(name: string): { api_base: string; api_key: string } | null {
  if (!ENV) return null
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
  ['这行是谁当初动的手', 'git_log'],
  ['把没用的那根线掐断', 'git_branch_delete'],
  ['让别的帮手替我把这摊子事干了', 'dispatch_subagent'],
  ['屏幕上的东西抄一份下来', 'clipboard_read'],
  ['把这个仓库的过往都翻出来', 'git_log'],
  ['给这版打个记号', 'git_tag_create'],
  ['看看这几处引用都散在哪儿', 'find_references'],
  ['把整份东西都盖过去', 'write_file'],
  ['跑到一半挂了的用例再跑一遍', 'run_tests'],
  ['把两边不一样的地方摆出来', 'git_diff'],
]

/**
 * 用例的期望工具**必须是真实注册的工具**（2026-12-01 补的守门）。
 *
 * 立因：此前两条用例期望 `git_blame`，而本仓 git 族里**没有**这个 Tool（blame 只能走
 * `run_command`），读数因此永远 MISS，还被当成"工具向量缺失"记进结论。名字写错必须先红。
 */
const MISSING_WANT = CASES.filter(([, want]) => !TOOLS.some((tool) => (tool as never as { name: string }).name === want))

/** 十条"压根不需要工具"的输入（与 relevance-gate 同源）：带真向量后也必须保持空。 */
const IRRELEVANT = [
  '1+1等于几', '你叫什么名字', '讲个笑话', '解释一下什么是熵', '今天心情不好',
  '推荐一部电影', '帮我写一首诗', '明天会下雨吗', '你觉得人生有意义吗', '翻译一下这段话',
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
 *
 * 读数（2026-12-01 复核，补进子代理三枚工厂工具后）：**185 枚工具 / 158 unique**，
 * 参考区含期望 **9/12**，词法全空 **7/12**，总耗时 16.5s（预热后缓存命中 0 请求）。
 * 仍 MISS 的三条如实登记，不粉饰：
 *   - "这段代码在哪些地方出现过" → grep：near 只给到 find_references(22%)，语义偏"引用查找"
 *   - "这行是谁当初动的手" → git_log：near 为空，git_log 的描述不含 blame 语义
 *   - "把没用的那根线掐断" → git_branch_delete：near 给成 debug_disconnect(19%)，语义漂移
 *
 * 读数（2026-12-01 第七轮，全空接管落地后）：词法全空 7/12 里，接管直接进 hits 的
 * 与参考区互补 —— 见本次运行的 `TAKEOVER`/`NEAR` 行，棘轮钉住"接管至少接住 2 条"
 * 与"十条无关输入带真向量后至多 1 条非空"（不硬塞的底线）。
 */
describe('e2e embedding', () => {
  it.skipIf(provider('nvidia') === null)('真语义向量在全空场景的召回', async () => {
    // 名字写错先红：期望工具必须是真实注册的工具（2026-12-01 立，见 MISSING_WANT 注释）
    expect(MISSING_WANT.map(([, want]) => want)).toEqual([])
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
    let takeoverHit = 0
    for (const [q, want] of CASES) {
      const off = searchTools(TOOLS as never, [q], [], 5)
      if (off.length === 0) lexicalEmpty += 1
      const queryVector = await embedder.embedQuery(q)
      const vectors = { queryVector: queryVector ?? [], toolVectors }
      const on = searchTools(TOOLS as never, [q], [], 5, vectors)
      const tookOver = off.length === 0 && on.length > 0
      if (tookOver && on.some((hit) => hit.tool.name === want)) takeoverHit += 1
      const neighbors = semanticNeighbors(TOOLS as never, vectors, 5)
      const found = neighbors.some((n) => n.name === want)
      if (found) neighborHit += 1
      console.log(`\n${tookOver ? 'TAKEOVER' : found ? 'NEAR' : 'MISS'} ${q} → ${want}` +
        `\n  ical: ${off.map((h) => `${h.tool.name}:${h.score.toFixed(1)}`).join(',') || '(空)'}` +
        `\n  vect: ${on.map((h) => `${h.tool.name}:${h.score.toFixed(1)}`).join(',') || '(空)'}` +
        `\n  near: ${neighbors.map((n) => `${n.name}:${(n.cosine * 100).toFixed(0)}%`).join(' | ') || '(空)'}`)
    }
    // 无关输入带真向量后：词法本身在这套 185 枚工具面上就有 3/10 的弱命中（与 gate 的
    // 155 枚面不同口径），真正要守的是"接管不许把关联网灌成工具"——见 irrelevantTakeover。
    let irrelevantNonEmpty = 0
    let irrelevantTakeover = 0
    let irrelevantLexicalEmpty = 0
    for (const q of IRRELEVANT) {
      const queryVector = await embedder.embedQuery(q)
      const off = searchTools(TOOLS as never, [q], [], 3)
      if (off.length === 0) irrelevantLexicalEmpty += 1
      const hits = searchTools(TOOLS as never, [q], [], 3, { queryVector: queryVector ?? [], toolVectors })
      if (hits.length > 0) irrelevantNonEmpty += 1
      if (off.length === 0 && hits.length > 0) {
        irrelevantTakeover += 1
        console.log(`IRRELEVANT-TAKEOVER ${q} → ${hits.map((h) => `${h.tool.name}:${h.score}`).join(',')}`)
      }
      if (off.length > 0) console.log(`IRRELEVANT-LEXICAL ${q} → ${off.map((h) => `${h.tool.name}:${h.score.toFixed(1)}`).join(',')}`)
    }
    console.log(`\n汇总: 词法全空 ${lexicalEmpty}/${CASES.length}，接管含期望 ${takeoverHit}/${CASES.length}，参考区含期望 ${neighborHit}/${CASES.length}，无关非空 ${irrelevantNonEmpty}/${IRRELEVANT.length}（词法空 ${irrelevantLexicalEmpty}，接管越界 ${irrelevantTakeover}），总耗时 ${Date.now() - started}ms`)
    // 棘轮：只许往上。空结果下参考区必须真的给出正确落点，否则这条能力等于没做。
    expect(toolVectors?.size ?? 0).toBeGreaterThan(150)
    // 2026-12-01 复核读数 9/12；棘轮取 8 留一条余量（换模型/缓存抖动时只降一条不误红）
    expect(neighborHit).toBeGreaterThanOrEqual(8)
    expect(lexicalEmpty).toBeGreaterThanOrEqual(4)
    // 第七轮实测：全空 7 条里只有 1 条余弦 ≥0.30（clipboard_read 36%，同场 browser_screenshot 38%）。
    // 棘轮取 1：只要接管真的接住过，就不许退回"注释承诺、代码没做"。
    expect(takeoverHit).toBeGreaterThanOrEqual(1)
    // 接管的安全底线：10 条无关输入一条都不许被接管（余弦天花板 0.165，门槛 0.30 留 13.5pp）
    expect(irrelevantTakeover).toBe(0)
    // 词法拒答（2026-12-01 第七轮）：8 分绝对地板 + 单字"写"护栏上线后，185 枚真实工具面下
    // 无关输入从 7/10 空升到 10/10 空。棘轮取 8：换模型/工具面扩充时只降两条不误红。
    expect(irrelevantLexicalEmpty).toBeGreaterThanOrEqual(8)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
