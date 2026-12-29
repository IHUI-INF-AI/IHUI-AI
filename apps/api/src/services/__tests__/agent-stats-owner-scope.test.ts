// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 战绩口径锁（2026-12-15 立）。
 *
 * 立因（同一个页面给出两个答案）：驾驶舱空态写「DevOps 工程师（近 7 天跑 5 次、
 * 成功率 20%）」，同一屏的「全员体检」写「未参战，这个窗口里没派过活」。前者取自
 * `listAgentDefinitions` 的 stats 查询、后者取自 `summarizeAgentHealth`，两块
 * 数据同一窗口、同一个词，却因为前者漏了 owner 收口而对着干。
 *
 * 内置角色是全平台共用一份定义，运行记录却按人分开：**定义共享不等于战绩共享**。
 * 这条锁只钉一件事 —— 两个统计都必须按 owner 收口，谁再把它摘掉就会在这里判红
 * （真值证明在 `agent-registry-real-db.test.ts` 的跨用户用例，那条需要真库）。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const SERVICE_DIR = join(process.cwd(), 'src', 'services')

function readService(file: string): string {
  return readFileSync(join(SERVICE_DIR, file), 'utf8')
}

/** 取出 `const statRows = await db` 到 `.groupBy(agentRuns.definitionId)` 之间的那段查询。 */
function statsQueryOf(source: string): string {
  const start = source.indexOf('const statRows = await db')
  expect(start, '列表战绩查询不见了：判据已失效，先确认 listAgentDefinitions 还在这份文件里').toBeGreaterThan(-1)
  const end = source.indexOf('.groupBy(agentRuns.definitionId)', start)
  expect(end, '列表战绩查询的 groupBy 锚点丢了').toBeGreaterThan(start)
  return source.slice(start, end)
}

describe('智能体战绩必须按 owner 收口', () => {
  it('列表战绩查询带 owner 过滤（否则别人的运行会算成我的）', () => {
    const query = statsQueryOf(readService('agent-registry-service.ts'))
    expect(query).toContain('eq(agentRuns.ownerUserId, actor.userId)')
  })

  it('全员体检的同名统计同样按 owner 收口（两处必须同一口径）', () => {
    const source = readService('agent-registry-runs-service.ts')
    const start = source.indexOf('export async function summarizeAgentHealth')
    expect(start).toBeGreaterThan(-1)
    const body = source.slice(start, start + 4000)
    expect(body).toContain('r.owner_user_id = ')
  })

  it('单定义履历列表也按 owner 收口（否则履历会列出别人的任务正文与失败原因）', () => {
    const source = readService('agent-registry-runs-service.ts')
    const start = source.indexOf('export async function listDefinitionRuns')
    expect(start, 'listDefinitionRuns 不见了：判据已失效，先确认函数还在').toBeGreaterThan(-1)
    const end = source.indexOf('const where = and(...filters)', start)
    expect(end, 'listDefinitionRuns 的 where 锚点丢了').toBeGreaterThan(start)
    expect(source.slice(start, end)).toContain('eq(agentRuns.ownerUserId, actor.userId)')
  })

  it('没跑过的智能体也返回 0 值战绩，别让前端把「0 次」画成「—」', () => {
    const source = readService('agent-registry-service.ts')
    expect(source, 'EMPTY_STATS 被摘掉了：前端又会把 0 次显示成读不到').toContain(
      'const EMPTY_STATS: AgentDefinitionStats',
    )
    expect(source).toContain('stats: statsByDefinition.get(row.id) ?? EMPTY_STATS')
  })
})

