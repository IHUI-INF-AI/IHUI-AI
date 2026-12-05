// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * O37/O38 ai-assist 组件单测(2026-12-05 补)
 *
 * 钉住四类行为,全部零外部依赖(不连后端、不开浏览器):
 *  ① 纯执行器 runAiAssistPlan:顺序执行 / 失败即停 / 逆序回滚 / 回滚失败态;
 *  ② 未登录上下文存档:save→read 往返、非法渠道拒收、clear 清空;
 *  ③ 交接提示词:渠道、错误码、发生时刻、错误原文四件现场必须带全;
 *  ④ 诊断卡三态:匿名(存档+登录入口)、就绪(cause/step 走受控词表)、失败(可重试)。
 */

import * as React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AiDiagnosisCard,
  buildAiAssistPrompt,
  clearPendingAssist,
  PENDING_ASSIST_KEY,
  readPendingAssist,
  runAiAssistPlan,
  savePendingAssist,
  type AiAssistContext,
  type AiAssistPlan,
} from '../ai-assist'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string | { pathname?: string }; children: React.ReactNode }) => (
    <a href={typeof href === 'string' ? href : (href.pathname ?? '#')}>{children}</a>
  ),
}))

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }))

import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const fetchMock = vi.mocked(fetchApi)

const ctx: AiAssistContext = {
  channel: 'payment',
  errorCode: 'payment.failed',
  errorText: '支付渠道返回 402',
}

function diagnosis(overrides: Record<string, unknown> = {}) {
  return {
    diagnosis: {
      causeCode: 'payment.failed',
      stepIds: ['check_payment', 'view_orders'],
      aiSummary: null,
      source: 'rules',
      retryable: true,
      ...overrides,
    },
  }
}

beforeEach(() => {
  window.sessionStorage.clear()
  useAuthStore.setState({ isAuthenticated: false })
  fetchMock.mockReset()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('runAiAssistPlan 纯执行器', () => {
  it('顺序执行并逐步上报 running→done', async () => {
    const order: string[] = []
    const plan: AiAssistPlan = {
      id: 'p1',
      title: '重下单',
      steps: [
        { id: 'a', label: 'A', kind: 'read', run: async () => void order.push('a') },
        { id: 'b', label: 'B', kind: 'read', run: async () => void order.push('b') },
      ],
    }
    const states: string[] = []
    const result = await runAiAssistPlan(plan, { onStep: (id, s) => states.push(`${id}:${s}`) })

    expect(order).toEqual(['a', 'b'])
    expect(result.status).toBe('done')
    expect(result.steps.map((s) => s.state)).toEqual(['done', 'done'])
    expect(states).toEqual(['a:running', 'a:done', 'b:running', 'b:done'])
  })

  it('中途失败即停,已执行步逆序回滚,失败步保留 failed', async () => {
    const rollbackOrder: string[] = []
    const plan: AiAssistPlan = {
      id: 'p2',
      title: '退款重试',
      steps: [
        { id: 'a', label: 'A', kind: 'write', run: async () => {}, rollback: async () => void rollbackOrder.push('a') },
        { id: 'b', label: 'B', kind: 'write', run: async () => {}, rollback: async () => void rollbackOrder.push('b') },
        {
          id: 'c',
          label: 'C',
          kind: 'write',
          run: async () => {
            throw new Error('boom')
          },
          rollback: async () => void rollbackOrder.push('c'),
        },
        { id: 'd', label: 'D', kind: 'read', run: async () => {} },
      ],
    }
    const result = await runAiAssistPlan(plan)

    expect(rollbackOrder).toEqual(['c', 'b', 'a'])
    expect(result.status).toBe('rolled-back')
    expect(result.failedStepId).toBe('c')
    expect(result.steps.map((s) => s.state)).toEqual(['rolled-back', 'rolled-back', 'failed', 'pending'])
  })

  it('回滚本身失败时整单落 rollback-failed,不谎报已回滚', async () => {
    const plan: AiAssistPlan = {
      id: 'p3',
      title: '半途',
      steps: [
        {
          id: 'a',
          label: 'A',
          kind: 'write',
          run: async () => {
            throw new Error('run')
          },
          rollback: async () => {
            throw new Error('rollback')
          },
        },
      ],
    }
    const result = await runAiAssistPlan(plan)

    expect(result.status).toBe('rollback-failed')
    expect(result.steps[0]?.state).toBe('rollback-failed')
  })
})

describe('未登录上下文存档', () => {
  it('save 自动补 occurredAt,read 原样取回', () => {
    savePendingAssist({ channel: 'search', errorCode: 'search.empty' })
    const raw = JSON.parse(window.sessionStorage.getItem(PENDING_ASSIST_KEY) ?? '{}') as {
      occurredAt?: string
    }
    expect(typeof raw.occurredAt).toBe('string')

    const back = readPendingAssist()
    expect(back?.channel).toBe('search')
    expect(back?.errorCode).toBe('search.empty')
    expect(back?.occurredAt).toBe(raw.occurredAt)
  })

  it('非法渠道与坏 JSON 一律拒收,不抛异常', () => {
    window.sessionStorage.setItem(PENDING_ASSIST_KEY, '{"channel":"nope"}')
    expect(readPendingAssist()).toBeNull()
    window.sessionStorage.setItem(PENDING_ASSIST_KEY, '{bad json')
    expect(readPendingAssist()).toBeNull()
  })

  it('clear 清空存档', () => {
    savePendingAssist(ctx)
    clearPendingAssist()
    expect(readPendingAssist()).toBeNull()
  })
})

describe('buildAiAssistPrompt 交接现场', () => {
  it('渠道、错误码、发生时刻、错误原文四件全带', () => {
    const captured: Record<string, unknown>[] = []
    const t = ((key: string, vars?: Record<string, unknown>) => {
      captured.push({ key, ...vars })
      return key
    }) as unknown as Parameters<typeof buildAiAssistPrompt>[1]

    buildAiAssistPrompt(ctx, t, '2026-12-05T10:00:00.000Z')

    expect(captured[0]).toMatchObject({
      key: 'handoffPrompt',
      channel: 'payment',
      errorCode: 'payment.failed',
      time: '2026-12-05T10:00:00.000Z',
      errorText: '支付渠道返回 402',
    })
  })

  it('缺错误码与原文时用占位符,不出现 undefined', () => {
    const captured: Record<string, unknown>[] = []
    const t = ((key: string, vars?: Record<string, unknown>) => {
      captured.push({ key, ...vars })
      return key
    }) as unknown as Parameters<typeof buildAiAssistPrompt>[1]

    buildAiAssistPrompt({ channel: 'generic' }, t, '2026-12-05T10:00:00.000Z')
    expect(captured[0]?.errorCode).toBe('—')
    expect(captured[0]?.errorText).toBe('—')
  })
})

describe('AiDiagnosisCard 三态', () => {
  it('匿名:存档上下文,给出登录入口与「交给 AI」', async () => {
    render(<AiDiagnosisCard ctx={ctx} />)

    const card = await screen.findByTestId('ai-diagnosis-card')
    expect(card.getAttribute('data-state')).toBe('anonymous')
    expect(screen.getByText('diagnosisLoginAction').closest('a')?.getAttribute('href')).toBe('/login')
    expect(screen.getByTestId('ai-assist-button')).toBeTruthy()
    expect(readPendingAssist()?.channel).toBe('payment')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('已登录:自动发起诊断,cause 与 step 走受控词表', async () => {
    useAuthStore.setState({ isAuthenticated: true })
    fetchMock.mockResolvedValue({ success: true, data: diagnosis() } as never)

    render(<AiDiagnosisCard ctx={ctx} />)

    const card = await screen.findByTestId('ai-diagnosis-card')
    await waitFor(() => expect(card.getAttribute('data-state')).toBe('ready'))
    expect(screen.getByText('cause.paymentFailed')).toBeTruthy()
    expect(screen.getByText('step.checkPayment')).toBeTruthy()
    expect(screen.getByText('step.viewOrders')).toBeTruthy()
    expect(screen.getByTestId('ai-diagnosis-source').textContent).toBe('diagnosisRulesNote')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as { body: string }).body) as {
      channel: string
      errorCode: string
      message: string
    }
    expect(body).toMatchObject({ channel: 'payment', errorCode: 'payment.failed', message: '支付渠道返回 402' })
  })

  it('后端不可用:落 failed,点重试会再打一次', async () => {
    useAuthStore.setState({ isAuthenticated: true })
    fetchMock.mockRejectedValueOnce(new Error('network'))

    render(<AiDiagnosisCard ctx={ctx} />)

    const card = await screen.findByTestId('ai-diagnosis-card')
    await waitFor(() => expect(card.getAttribute('data-state')).toBe('failed'))

    fetchMock.mockResolvedValueOnce({ success: true, data: diagnosis() } as never)
    fireEvent.click(screen.getByText('diagnosisRetry'))
    await waitFor(() => expect(card.getAttribute('data-state')).toBe('ready'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
