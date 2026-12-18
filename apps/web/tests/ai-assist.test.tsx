// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全站空态/错误态 AI 接力(O37/O38)组件单测。
 *
 * 钉死的契约:
 *   ① buildAiAssistPrompt 把渠道/错误码/时间/错误原文带进交接提示词;
 *   ② 「交给 AI」= 写对话草稿 + 展开助手面板(已登录 draftAutoSend=true,未登录只预填);
 *   ③ 诊断卡已登录自动 POST /api/ai-assist/diagnose 并渲染原因+下一步;
 *   ④ 诊断请求失败 → 显示不可用 + 重试按钮,重试成功恢复;
 *   ⑤ 未登录诊断卡把上下文存 sessionStorage;登录态下 AiAssistResumer 取出、清空并交接。
 *
 * next-intl 用回显 key 的桩(断言键名,不复制五语文案 —— §22c);stores 与 fetchApi 走替身。
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const authState = { isAuthenticated: false }
  const chatState = { draftInput: null as string | null, draftAutoSend: false }
  const chatSetState = vi.fn()
  const openPanel = vi.fn()
  const fetchApi = vi.fn()
  return { authState, chatState, chatSetState, openPanel, fetchApi }
})

vi.mock('next-intl', () => ({
  useTranslations: () => {
    const t = (key: string, params?: Record<string, unknown>) =>
      params ? `aiAssist.${key}(${Object.keys(params).join(',')})` : `aiAssist.${key}`
    return t
  },
}))

vi.mock('@/stores/auth', () => {
  const useAuthStore = (selector?: (s: { isAuthenticated: boolean }) => unknown) =>
    selector ? selector(mocks.authState) : mocks.authState
  useAuthStore.getState = () => mocks.authState
  return { useAuthStore }
})

vi.mock('@/stores/chat', () => ({
  useChatStore: { setState: mocks.chatSetState, getState: () => mocks.chatState },
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openPanel: mocks.openPanel }) },
}))

vi.mock('@/lib/api', () => ({
  fetchApi: mocks.fetchApi,
}))

import {
  AiAssistButton,
  AiAssistResumer,
  AiDiagnosisCard,
  AiPlanCard,
  PENDING_ASSIST_KEY,
  buildAiAssistPrompt,
  runAiAssistPlan,
} from '../src/components/ai/ai-assist'
import { AiStuckHint } from '../src/components/ai/ai-stuck-hint'

function tStub() {
  return ((key: string, params?: Record<string, unknown>) =>
    params ? `aiAssist.${key}(${Object.keys(params).join(',')})` : `aiAssist.${key}`) as never
}

beforeEach(() => {
  mocks.authState.isAuthenticated = false
  mocks.chatState.draftInput = null
  mocks.chatState.draftAutoSend = false
  mocks.chatSetState.mockReset()
  mocks.openPanel.mockReset()
  mocks.fetchApi.mockReset()
  window.sessionStorage.clear()
})

afterEach(() => {
  cleanup()
})

describe('buildAiAssistPrompt', () => {
  it('把渠道/错误码/时间/错误原文四参数带进提示词', () => {
    const prompt = buildAiAssistPrompt(
      { channel: 'login', errorCode: 'oauth_denied', errorText: 'access_denied' },
      tStub(),
      '2026-12-03T10:00:00.000Z',
    )
    // 键名 + 参数键集合回显(桩口径):四占位都必须由调用方提供
    expect(prompt).toBe('aiAssist.handoffPrompt(channel,errorCode,time,errorText)')
  })
})

describe('AiAssistButton', () => {
  it('未登录点击只预填草稿,不自动发送,并显示已预填', async () => {
    render(<AiAssistButton ctx={{ channel: 'search', errorCode: 'empty' }} />)
    fireEvent.click(screen.getByRole('button'))
    await waitFor(() => {
      expect(mocks.chatSetState).toHaveBeenCalledWith({
        draftInput: expect.stringContaining('aiAssist.handoffPrompt'),
        draftAutoSend: false,
      })
    })
    expect(mocks.openPanel).toHaveBeenCalledTimes(1)
    await screen.findByText('aiAssist.assistDrafted')
  })

  it('已登录点击直接发出(draftAutoSend=true)', async () => {
    mocks.authState.isAuthenticated = true
    render(<AiAssistButton ctx={{ channel: 'list', errorCode: 'orders_empty' }} />)
    fireEvent.click(screen.getByRole('button'))
    await waitFor(() => {
      expect(mocks.chatSetState).toHaveBeenCalledWith({
        draftInput: expect.stringContaining('aiAssist.handoffPrompt'),
        draftAutoSend: true,
      })
    })
  })
})

describe('AiDiagnosisCard', () => {
  it('未登录:显示登录入口并把上下文存档,不发请求', async () => {
    render(
      <AiDiagnosisCard ctx={{ channel: 'upload', errorCode: 'failed', errorText: '文件过大' }} />,
    )
    expect(screen.getByText('aiAssist.diagnosisTitle')).toBeTruthy()
    // 登录链接
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/login')
    // 不发诊断请求
    expect(mocks.fetchApi).not.toHaveBeenCalled()
    // 上下文已存档(登录后由 AiAssistResumer 接续)
    const raw = window.sessionStorage.getItem(PENDING_ASSIST_KEY)
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw as string)).toMatchObject({ channel: 'upload', errorCode: 'failed' })
  })

  it('已登录:自动请求诊断并渲染原因与下一步', async () => {
    mocks.authState.isAuthenticated = true
    mocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        diagnosis: {
          causeCode: 'upload.failed',
          stepIds: ['check_file_size', 'retry'],
          aiSummary: '文件可能超过大小上限。',
          source: 'ai',
          retryable: true,
        },
      },
    })
    render(<AiDiagnosisCard ctx={{ channel: 'upload', errorText: 'file too large' }} />)
    await screen.findByText('aiAssist.cause.uploadFailed')
    expect(screen.getByText('文件可能超过大小上限。')).toBeTruthy()
    expect(screen.getByText('aiAssist.step.checkFileSize')).toBeTruthy()
    expect(screen.getByText('aiAssist.step.retry')).toBeTruthy()
    expect(screen.getByText('aiAssist.diagnosisSourceAi')).toBeTruthy()
    expect(mocks.fetchApi).toHaveBeenCalledWith(
      '/api/ai-assist/diagnose',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('请求失败显示不可用与重试,重试成功恢复', async () => {
    mocks.authState.isAuthenticated = true
    mocks.fetchApi.mockRejectedValueOnce(new Error('network down'))
    mocks.fetchApi.mockResolvedValueOnce({
      success: true,
      data: {
        diagnosis: {
          causeCode: 'search.service_error',
          stepIds: ['retry'],
          aiSummary: null,
          source: 'rules',
          retryable: false,
        },
      },
    })
    render(<AiDiagnosisCard ctx={{ channel: 'search', errorCode: 'boom' }} />)
    await screen.findByText('aiAssist.diagnosisFailed')
    fireEvent.click(screen.getByText('aiAssist.diagnosisRetry'))
    await screen.findByText('aiAssist.cause.searchServiceError')
    expect(screen.getByText('aiAssist.diagnosisRulesNote')).toBeTruthy()
  })

  it('未知 causeCode 回落 genericUnknown,不回显裸码', async () => {
    mocks.authState.isAuthenticated = true
    mocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        diagnosis: {
          causeCode: 'totally.unknown',
          stepIds: ['no_such_step'],
          aiSummary: null,
          source: 'rules',
          retryable: false,
        },
      },
    })
    render(<AiDiagnosisCard ctx={{ channel: 'generic' }} />)
    await screen.findByText('aiAssist.cause.genericUnknown')
    expect(screen.queryByText(/totally\.unknown/)).toBeNull()
    expect(screen.queryByText(/no_such_step/)).toBeNull()
  })

  it('actions 默认带确认:点按钮不执行,确认后才执行', async () => {
    mocks.authState.isAuthenticated = true
    mocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        diagnosis: {
          causeCode: 'list.empty',
          stepIds: ['retry'],
          aiSummary: null,
          source: 'rules',
          retryable: false,
        },
      },
    })
    const run = vi.fn()
    render(
      <AiDiagnosisCard
        ctx={{ channel: 'list' }}
        actions={[{ id: 'reload', label: '重新加载', run }]}
      />,
    )
    await screen.findByText('aiAssist.cause.genericUnknown')
    fireEvent.click(screen.getByTestId('ai-action-reload'))
    expect(run).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('aiAssist.actionConfirmOk'))
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('confirm:false 的只读动作点击即执行', async () => {
    mocks.authState.isAuthenticated = true
    mocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        diagnosis: {
          causeCode: 'list.empty',
          stepIds: ['retry'],
          aiSummary: null,
          source: 'rules',
          retryable: false,
        },
      },
    })
    const run = vi.fn()
    render(
      <AiDiagnosisCard
        ctx={{ channel: 'list' }}
        actions={[{ id: 'refresh', label: '刷新', confirm: false, run }]}
      />,
    )
    await screen.findByText('aiAssist.cause.genericUnknown')
    fireEvent.click(screen.getByTestId('ai-action-refresh'))
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('runAiAssistPlan', () => {
  it('顺序执行全部步骤并返回 done', async () => {
    const order: string[] = []
    const result = await runAiAssistPlan({
      id: 'p1',
      title: '修复',
      steps: [
        {
          id: 'a',
          label: 'A',
          kind: 'read',
          run: () => {
            order.push('a')
          },
        },
        {
          id: 'b',
          label: 'B',
          kind: 'write',
          run: async () => {
            order.push('b')
          },
        },
      ],
    })
    expect(order).toEqual(['a', 'b'])
    expect(result.status).toBe('done')
    expect(result.steps).toEqual([
      { id: 'a', state: 'done' },
      { id: 'b', state: 'done' },
    ])
  })

  it('中途失败即停,已执行步(含失败步)逆序回滚', async () => {
    const order: string[] = []
    const rollbackOrder: string[] = []
    const result = await runAiAssistPlan({
      id: 'p2',
      title: '修复',
      steps: [
        {
          id: 'a',
          label: 'A',
          kind: 'write',
          run: () => {
            order.push('a')
          },
          rollback: () => {
            rollbackOrder.push('a')
          },
        },
        {
          id: 'b',
          label: 'B',
          kind: 'write',
          run: () => {
            order.push('b')
          },
          rollback: () => {
            rollbackOrder.push('b')
          },
        },
        {
          id: 'c',
          label: 'C',
          kind: 'write',
          run: () => {
            order.push('c')
            throw new Error('boom')
          },
          rollback: () => {
            rollbackOrder.push('c')
          },
        },
        {
          id: 'd',
          label: 'D',
          kind: 'write',
          run: () => {
            order.push('d')
          },
        },
      ],
    })
    expect(order).toEqual(['a', 'b', 'c'])
    expect(rollbackOrder).toEqual(['c', 'b', 'a'])
    expect(result.status).toBe('rolled-back')
    expect(result.failedStepId).toBe('c')
    // 失败步保留 failed(它是失败点)
    expect(result.steps.find((s) => s.id === 'c')).toEqual({ id: 'c', state: 'failed' })
    // 已完成步标记为已回滚
    expect(result.steps.find((s) => s.id === 'a')).toEqual({ id: 'a', state: 'rolled-back' })
    // 未执行步保持 pending
    expect(result.steps.find((s) => s.id === 'd')).toEqual({ id: 'd', state: 'pending' })
  })

  it('回滚失败如实记为 rollback-failed,其余步继续尽力回滚', async () => {
    const result = await runAiAssistPlan({
      id: 'p3',
      title: '修复',
      steps: [
        { id: 'a', label: 'A', kind: 'write', run: () => {}, rollback: () => {} },
        {
          id: 'b',
          label: 'B',
          kind: 'write',
          run: () => {},
          rollback: () => {
            throw new Error('rollback failed')
          },
        },
        {
          id: 'c',
          label: 'C',
          kind: 'write',
          run: () => {
            throw new Error('boom')
          },
          rollback: () => {},
        },
      ],
    })
    expect(result.status).toBe('rollback-failed')
    expect(result.steps.find((s) => s.id === 'c')?.state).toBe('failed')
    expect(result.steps.find((s) => s.id === 'b')?.state).toBe('rollback-failed')
    // 前序步仍被尽力回滚,不因一处失败而放弃
    expect(result.steps.find((s) => s.id === 'a')?.state).toBe('rolled-back')
  })
})

describe('AiPlanCard', () => {
  it('含写步:先弹确认,确认后才执行并给回执', async () => {
    const run = vi.fn()
    render(
      <AiPlanCard
        plan={{
          id: 'p',
          title: '修复计划',
          steps: [{ id: 'w', label: '清理缓存', kind: 'write', run }],
        }}
      />,
    )
    fireEvent.click(screen.getByTestId('ai-plan-run'))
    expect(run).not.toHaveBeenCalled()
    expect(screen.getByText('aiAssist.planConfirmTitle')).toBeTruthy()
    fireEvent.click(screen.getByText('aiAssist.actionConfirmOk'))
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    const summary = await screen.findByTestId('ai-plan-summary')
    expect(summary.getAttribute('data-status')).toBe('done')
    expect(summary.textContent).toBe('aiAssist.planDone')
  })

  it('纯读计划点击即执行,不弹确认', async () => {
    const run = vi.fn()
    render(
      <AiPlanCard
        plan={{
          id: 'p',
          title: '检查计划',
          steps: [{ id: 'r', label: '重新加载', kind: 'read', run }],
        }}
      />,
    )
    fireEvent.click(screen.getByTestId('ai-plan-run'))
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('aiAssist.planConfirmTitle')).toBeNull()
  })
})

describe('AiAssistResumer', () => {
  it('登录态下取出待续上下文、清空存档并交接', async () => {
    mocks.authState.isAuthenticated = true
    window.sessionStorage.setItem(
      PENDING_ASSIST_KEY,
      JSON.stringify({
        channel: 'login',
        errorCode: 'callback_failed',
        errorText: 'access_denied',
        occurredAt: '2026-12-03T09:00:00.000Z',
      }),
    )
    render(<AiAssistResumer />)
    await waitFor(() => {
      expect(mocks.chatSetState).toHaveBeenCalledWith({
        draftInput: expect.stringContaining('aiAssist.handoffPrompt'),
        draftAutoSend: true,
      })
    })
    expect(mocks.openPanel).toHaveBeenCalledTimes(1)
    expect(window.sessionStorage.getItem(PENDING_ASSIST_KEY)).toBeNull()
  })

  it('无待续上下文时零交接', async () => {
    mocks.authState.isAuthenticated = true
    render(<AiAssistResumer />)
    await Promise.resolve()
    expect(mocks.chatSetState).not.toHaveBeenCalled()
    expect(mocks.openPanel).not.toHaveBeenCalled()
  })

  it('登录后把未登录预填的草稿端回用户面前:只开面板,不改草稿、不自动发送', async () => {
    mocks.authState.isAuthenticated = true
    mocks.chatState.draftInput = 'aiAssist.handoffPrompt(channel,errorCode,time,errorText)'
    mocks.chatState.draftAutoSend = false
    render(<AiAssistResumer />)
    await waitFor(() => expect(mocks.openPanel).toHaveBeenCalledTimes(1))
    expect(mocks.chatSetState).not.toHaveBeenCalled()
  })

  it('草稿已被标记自动发送时不重复开面板(已登录直发那一路)', async () => {
    mocks.authState.isAuthenticated = true
    mocks.chatState.draftInput = 'aiAssist.handoffPrompt(channel,errorCode,time,errorText)'
    mocks.chatState.draftAutoSend = true
    render(<AiAssistResumer />)
    await Promise.resolve()
    await Promise.resolve()
    expect(mocks.openPanel).not.toHaveBeenCalled()
  })
})

describe('AiStuckHint', () => {
  it('未在加载时零渲染(不给正常快加载制造噪音)', () => {
    render(<AiStuckHint active={false} />)
    expect(screen.queryByTestId('ai-assist-button')).toBeNull()
  })

  it('加载超过阈值才浮现提示与「交给 AI」按钮', async () => {
    vi.useFakeTimers()
    try {
      render(<AiStuckHint active delayMs={3000} />)
      expect(screen.queryByTestId('ai-assist-button')).toBeNull()
      await act(async () => {
        vi.advanceTimersByTime(2999)
      })
      expect(screen.queryByTestId('ai-assist-button')).toBeNull()
      await act(async () => {
        vi.advanceTimersByTime(1)
      })
      expect(screen.getByText(/aiAssist\.stuckTitle/)).toBeTruthy()
      expect(screen.getByTestId('ai-assist-button')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('加载中途结束时计时作废,不浮现', async () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(<AiStuckHint active delayMs={3000} />)
      await act(async () => {
        vi.advanceTimersByTime(2000)
      })
      rerender(<AiStuckHint active={false} delayMs={3000} />)
      await act(async () => {
        vi.advanceTimersByTime(5000)
      })
      expect(screen.queryByTestId('ai-assist-button')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
