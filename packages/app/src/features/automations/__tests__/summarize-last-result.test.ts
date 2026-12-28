// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `summarizeLastResult` 展示归一 —— 回归锁(2026-12-16 真机档案立)。
 *
 * 立因:后端 `/api/automations` 的 `lastResult.summary` 真实形态是「```json + 多行 JSON」整段,
 * 早先卡片把它原样糊上去,真机显示成「上次运行: ```json {」。当日后端失败诊断 JSON 的键只有
 * status / reason / diagnosis / actions_taken / next_steps(没有 summary/message 这类正文字段),
 * 只按正文字段取会取空、退回整段原文,于是又糊回 `{ "status": "failed", …`。
 * 本测试用**线上原文逐字**锁定:必须取到 diagnosis[0] 那句中文人话,且不得残留花括号/引号/反引号。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('react-native', async () => {
  const react = await import('react')
  const stub = (name: string) => {
    const C = (props: Record<string, unknown>) =>
      react.createElement(name, null, (props.children as React.ReactNode) ?? null)
    C.displayName = name
    return C
  }
  return {
    View: stub('div'),
    Text: stub('span'),
    ScrollView: stub('div'),
    StyleSheet: { create: (s: unknown) => s, flatten: (s: unknown) => s },
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default },
  }
})

vi.mock('@ihui/ui-native', () => ({
  badgeBox: () => ({}),
  cardSurface: () => ({}),
  Loading: () => null,
  Button: ({ children }: { children?: React.ReactNode }) => children ?? null,
  Tappable: ({ children }: { children?: React.ReactNode }) => children ?? null,
  Refreshable: ({ children }: { children?: React.ReactNode }) => children ?? null,
}))

const { summarizeLastResult } = await import('../AutomationsScreen')

/** 线上原文(2026-12-16 15:1x 拉自 https://api.aizhs.top/api/automations 首条) */
const LIVE_SUMMARY = [
  '```json',
  '{',
  '  "status": "failed",',
  '  "reason": "external_dependencies_unavailable",',
  '  "diagnosis": [',
  '    "无法执行步骤一（读取证据）：环境缺少可用的 PostgreSQL 实例，`apps/ai-service/.env` 中的 `DATABASE_URL` 指向的数据库服务不可达或不存在。",',
  '    "无法执行步骤三（复查额度）：无法访问 Trae 平台的 `getQuota` 接口。"',
  '  ],',
  '  "actions_taken": [],',
  '  "next_steps": [',
  '    "请用户提供可访问的 PostgreSQL 数据库连接信息。"',
  '  ],',
  '  "report_written": false',
  '}',
  '```',
].join('\n')

describe('summarizeLastResult 展示归一', () => {
  it('线上真实 summary ⇒ 取 diagnosis[0] 中文人话,不残留代码块残渣', () => {
    const out = summarizeLastResult(LIVE_SUMMARY, 40)
    expect(out).toBeTruthy()
    expect(out).not.toContain('{')
    expect(out).not.toContain('"')
    expect(out).not.toContain('`')
    expect(out).not.toContain('```')
    expect(out).not.toContain('json')
    expect(out).toContain('无法执行步骤一')
  })

  it('只有 status/reason 的 JSON ⇒ 退 reason 原文,仍不带花括号引号', () => {
    const out = summarizeLastResult('```json\n{ "status": "failed", "reason": "timeout" }\n```')
    expect(out).toBe('timeout')
  })

  it('截断到解析不开的 JSON ⇒ 只留字符串值,不糊花括号', () => {
    const out = summarizeLastResult('```json\n{\n  "status": "failed",\n  "reason": "external_dependencies_unava')
    expect(out).toBeTruthy()
    expect(out).not.toContain('{')
    expect(out).not.toContain('status')
    expect(out).toContain('failed')
  })

  it('纯文本原样返回,行内反引号剥掉', () => {
    expect(summarizeLastResult('任务完成，结果见 `reports/a.md`')).toBe('任务完成，结果见 reports/a.md')
  })

  it('空值 ⇒ null(卡片回落「还没有运行记录」文案)', () => {
    expect(summarizeLastResult(null)).toBeNull()
    expect(summarizeLastResult('')).toBeNull()
    expect(summarizeLastResult('   \n  ')).toBeNull()
  })

  it('超长按词边界截断并加省略号,英文单词不切半', () => {
    const out = summarizeLastResult('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu', 24)
    expect(out?.endsWith('…')).toBe(true)
    expect(out).toBe('alpha beta gamma delta…')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
