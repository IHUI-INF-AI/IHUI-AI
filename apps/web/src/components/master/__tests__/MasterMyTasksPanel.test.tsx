// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasterMyTasksPanel } from '../MasterMyTasksPanel'

interface FetchCall {
  url: string
  init?: RequestInit
}

function ok(data: unknown) {
  return {
    ok: true,
    json: async () => ({ code: 0, message: 'ok', data }),
  }
}

const runningRun = {
  id: 'run-1',
  definitionName: '内容策划助手',
  goal: '拆三个今天的选题',
  status: 'running',
  mode: 'single',
  createdAt: '2026-11-28T02:00:00.000Z',
  startedAt: null,
  endedAt: null,
  artifactCount: 0,
  errorMessage: null,
}

const doneRun = {
  ...runningRun,
  id: 'run-2',
  definitionName: '数据复盘助手',
  goal: '复盘上周发布数据',
  status: 'succeeded',
  parentRunId: 'parent-run-1',
  createdAt: '2026-11-27T02:00:00.000Z',
  artifactCount: 2,
}

let calls: FetchCall[] = []

beforeEach(() => {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.includes('/runs?limit=100')) {
        return ok({ items: [runningRun, doneRun], total: 2 })
      }
      return ok({ items: [] })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterMyTasksPanel', () => {
  it('列当前账号发起过的全部运行，不按 sessionId 裁剪', async () => {
    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    expect(screen.getByText('复盘上周发布数据')).toBeTruthy()
    expect(screen.getByText('对话任务')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '我的任务' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '进行中' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '已完成' })).toBeTruthy()
    expect(screen.getByLabelText('进行中')).toBeTruthy()

    const runsCall = calls.find((call) => call.url.includes('/runs?limit=100'))
    expect(runsCall?.url).not.toContain('sessionId')
  })

  it('任务控制并进本页，不再单独开一个任务运行入口', async () => {
    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    fireEvent.click(screen.getByText('卡住的任务？按编号精确控制'))

    await waitFor(() => expect(screen.getByRole('heading', { name: '精确控制某条任务' })).toBeTruthy())
    expect(screen.getByPlaceholderText('粘贴任务编号')).toBeTruthy()
  })
})
