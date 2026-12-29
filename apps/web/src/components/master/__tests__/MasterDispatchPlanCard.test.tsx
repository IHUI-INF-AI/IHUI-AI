// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import zh from '@ihui/i18n/messages/web/zh-CN.json'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import {
  buildPlanConfirmText,
  CONFIRM_PLAN_EVENT,
  extractDispatchPlan,
  MasterDispatchPlanCard,
  type DispatchPlan,
} from '../MasterDispatchPlanCard'

afterEach(cleanup)

const plan: DispatchPlan = {
  mode: 'hierarchical',
  modeLabel: '两级分层',
  goal: '把这次改动的风险点梳理清楚',
  participants: [
    {
      id: 'def-a',
      name: 'reviewer-a',
      displayName: '代码评审',
      role: 'reviewer',
      tools: ['read_file'],
    },
    {
      id: 'def-b',
      name: 'tester-b',
      displayName: '测试执行',
      role: 'tester',
      tools: ['run_command'],
    },
  ],
  lead: {
    id: 'def-a',
    name: 'reviewer-a',
    displayName: '代码评审',
    role: 'reviewer',
    tools: ['read_file'],
  },
  steps: [
    { index: 1, name: 'reviewer-a', displayName: '代码评审', goal: '先读改动' },
    { index: 2, name: 'tester-b', displayName: '测试执行', goal: '跑一遍用例' },
  ],
  estimatedRuns: 6,
  notes: ['预演模式：没有创建 run，也不会调用模型。'],
}

describe('extractDispatchPlan', () => {
  it('兼容工具回执 {data:{planOnly,plan}} 与直接 {planOnly,plan} 两层形状', () => {
    expect(extractDispatchPlan({ data: { planOnly: true, plan } })).toMatchObject(plan)
    expect(extractDispatchPlan({ planOnly: true, plan })).toMatchObject(plan)
  })

  it('真派结果、错误回执与残缺方案一律不渲染方案卡', () => {
    expect(extractDispatchPlan({ data: { runId: 'run-1', status: 'completed' } })).toBeNull()
    expect(extractDispatchPlan({ ok: false, error: { code: 'X' } })).toBeNull()
    expect(extractDispatchPlan({ planOnly: true, plan: { mode: 'single' } })).toBeNull()
    expect(extractDispatchPlan(null)).toBeNull()
  })
})

describe('buildPlanConfirmText', () => {
  it('只说人话：模式、目标、参与者与分工，不带 definitionId', () => {
    const translate = (key: string, values?: Record<string, string | number>) => {
      const template = (zh.masterDispatch as Record<string, string>)[key] ?? key
      return template.replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    }
    const text = buildPlanConfirmText(plan, translate)

    expect(text).toContain('按刚才的「两级分层」方案执行')
    expect(text).toContain('参与者：代码评审、测试执行')
    expect(text).toContain('1. 代码评审：先读改动')
    expect(text).not.toContain('def-a')
  })
})

describe('MasterDispatchPlanCard', () => {
  it('渲染模式、参与者、分工与预计运行次数', () => {
    render(<MasterDispatchPlanCard plan={plan} />)

    expect(screen.getByText('派单方案')).toBeTruthy()
    expect(screen.getByText('两级分层')).toBeTruthy()
    expect(screen.getByText('预计 6 次运行')).toBeTruthy()
    expect(screen.getAllByText(/代码评审/).length).toBeGreaterThan(0)
    expect(screen.getByText('先读改动')).toBeTruthy()
  })

  it('点「按这个方案执行」广播 CONFIRM_PLAN_EVENT，由对话面板发回总管', () => {
    const handler = vi.fn()
    window.addEventListener(CONFIRM_PLAN_EVENT, handler)
    render(<MasterDispatchPlanCard plan={plan} />)

    fireEvent.click(screen.getByRole('button', { name: /按这个方案执行/ }))

    expect(handler).toHaveBeenCalledTimes(1)
    const event = handler.mock.calls[0]?.[0] as CustomEvent<{ plan: DispatchPlan }>
    expect(event.detail.plan.goal).toBe(plan.goal)
    window.removeEventListener(CONFIRM_PLAN_EVENT, handler)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
