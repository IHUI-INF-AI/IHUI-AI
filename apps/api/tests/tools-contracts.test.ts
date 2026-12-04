// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ITCP 工具契约只读视图测试(O39 P2)。
 *
 * 钉死的契约:
 *   ① 视图总数与注册表条数一致,byRisk 三档合计等于总数(不丢行、不重复计数);
 *   ② 当前注册表全量工具都带权限声明(byRisk.other === 0),缺声明会被如实归 other;
 *   ③ q 过滤大小写不敏感,risk 过滤只返回该档;
 *   ④ 畸形条目(缺 name / 缺 permission)不崩、不误报为已声明。
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { buildContractsView } from '../src/routes/tools'

interface RawRegistry {
  tools?: Array<{ name?: string; permission?: unknown }>
}

const registryPath = path.resolve(process.cwd(), '..', '..', 'protocol', 'itcp-registry.json')
const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as RawRegistry

describe('buildContractsView', () => {
  it('视图总数与注册表条数一致,三档风险合计等于总数', () => {
    const view = buildContractsView(registry as never)
    expect(view.state).toBe('ok')
    expect(view.total).toBe((registry.tools ?? []).length)
    expect(view.filtered).toBe(view.total)
    expect(
      view.summary.byRisk.read +
        view.summary.byRisk.write +
        view.summary.byRisk.dangerous +
        view.summary.byRisk.other,
    ).toBe(view.total)
  })

  it('当前注册表全量工具都带权限声明(other 为 0)', () => {
    const view = buildContractsView(registry as never)
    expect(view.summary.byRisk.other).toBe(0)
    expect(view.tools.every((tool) => typeof tool.riskLevel === 'string')).toBe(true)
  })

  it('q 过滤大小写不敏感', () => {
    const view = buildContractsView(registry as never, { q: 'RUN_COMMAND' })
    expect(view.filtered).toBeGreaterThan(0)
    expect(view.tools.every((tool) => tool.name.toLowerCase().includes('run_command'))).toBe(true)
  })

  it('risk 过滤只返回该档', () => {
    const view = buildContractsView(registry as never, { risk: 'dangerous' })
    expect(view.filtered).toBeGreaterThan(0)
    expect(view.tools.every((tool) => tool.riskLevel === 'dangerous')).toBe(true)
    expect(view.total).toBe((registry.tools ?? []).length)
  })

  it('畸形条目:缺 name 丢弃,缺 permission 归 other 且不崩', () => {
    const view = buildContractsView({
      tools: [
        { name: 'ok_tool', permission: { riskLevel: 'read', effectScope: 'workspace' } },
        { permission: { riskLevel: 'write' } },
        { name: 'bare_tool' },
      ],
    })
    expect(view.total).toBe(2)
    expect(view.tools.map((tool) => tool.name).sort()).toEqual(['bare_tool', 'ok_tool'])
    expect(view.summary.byRisk.read).toBe(1)
    expect(view.summary.byRisk.other).toBe(1)
    expect(view.summary.byScope.unknown).toBe(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
