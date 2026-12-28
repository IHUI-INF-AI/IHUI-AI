#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI World 数据契约检查(2026-11-30 立)
 *
 * 背景:生产曾因同步任务按旧目录 prune,把 30 个国内应用 + 24 个国内工具
 * 置为下线,公网应用集从 90 掉到 60、工具榜从 86 掉到 62。
 *
 * 这个脚本是部署后的硬门:低于基线直接 exit 1,不要靠肉眼截图验收。
 *
 * 用法:
 *   node apps/api/scripts/check-aiworld-contract.mjs
 *   AIWORLD_API_BASE=https://api.aizhs.top node apps/api/scripts/check-aiworld-contract.mjs
 */

const API_BASE = (process.env.AIWORLD_API_BASE || 'https://api.aizhs.top').replace(/\/+$/, '')

const BASELINE = {
  apps: 90,
  appsCn: 47,
  appsGlobal: 43,
  tools: 86,
  toolsCn: 33,
  toolsGlobal: 53,
  news: 8000,
  papers: 4000,
  projects: 60,
}

async function getJson(pathname) {
  let lastError
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(`${API_BASE}${pathname}`, {
        signal: AbortSignal.timeout(20_000),
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`${pathname} HTTP ${res.status}`)
      const body = await res.json()
      const ok = body?.success === true || body?.code === 0
      if (!ok) {
        throw new Error(`${pathname} failed: ${body?.error ?? body?.message ?? 'unknown'}`)
      }
      return body.data
    } catch (error) {
      lastError = error
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 600))
    }
  }
  throw lastError
}

async function total(pathname) {
  const data = await getJson(pathname)
  return Number(data.total ?? data.items?.length ?? 0)
}

async function main() {
  const [apps, tools, appsCn, appsGlobal, toolsCn, toolsGlobal, news, papers, projects] =
    await Promise.all([
      total('/api/ai-world/apps?limit=1&offset=0'),
      total('/api/ai-world/tools?limit=1&offset=0'),
      total('/api/ai-world/apps?limit=1&offset=0&region=cn'),
      total('/api/ai-world/apps?limit=1&offset=0&region=global'),
      total('/api/ai-world/tools?limit=1&offset=0&region=cn'),
      total('/api/ai-world/tools?limit=1&offset=0&region=global'),
      total('/api/ai-world/news?limit=1&offset=0'),
      total('/api/ai-world/papers?limit=1&offset=0'),
      total('/api/ai-world/projects?limit=1&offset=0'),
    ])

  const pinnedData = await getJson('/api/ai-world/apps?limit=100&offset=0&pinned=1')
  const pinned = (pinnedData.items ?? []).filter(
    (item) => item?.metadata?.pinned === true || item?.metadata?.pinned === 1,
  )

  const checks = [
    ['apps', apps, BASELINE.apps],
    ['appsCn', appsCn, BASELINE.appsCn],
    ['appsGlobal', appsGlobal, BASELINE.appsGlobal],
    ['tools', tools, BASELINE.tools],
    ['toolsCn', toolsCn, BASELINE.toolsCn],
    ['toolsGlobal', toolsGlobal, BASELINE.toolsGlobal],
    ['news', news, BASELINE.news],
    ['papers', papers, BASELINE.papers],
    ['projects', projects, BASELINE.projects],
  ]

  const failures = checks.filter(([, actual, min]) => actual < min)
  if (pinned.length !== 1) failures.push(['pinnedCount', pinned.length, 1])
  if (pinned[0]?.source !== 'ihui-ai') failures.push(['pinnedSource', pinned[0]?.source ?? 'none', 'ihui-ai'])

  console.log(
    JSON.stringify(
      {
        apiBase: API_BASE,
        counts: Object.fromEntries(checks.map(([key, actual, min]) => [key, { actual, min }])),
        pinned: pinned.map((item) => ({ id: item.id, source: item.source, title: item.title })),
        ok: failures.length === 0,
      },
      null,
      2,
    ),
  )

  if (failures.length > 0) {
    console.error('AI World contract failed:', failures)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error('AI World contract check error:', error)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
