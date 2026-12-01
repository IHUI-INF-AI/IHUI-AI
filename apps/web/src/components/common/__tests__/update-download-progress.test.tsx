// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
//
// 下载细进度条（2026-11-26 新增）渲染锁：
//   ① 仅在“有可用更新 ∧ 后台下载中(percent 有值) ∧ 尚未 ready”时出现；
//   ② 一旦 ready，进度条退场，只剩“立即重启”胶囊（两块 UI 互斥）；
//   ③ 进度条无操作按钮 —— 不抢焦点，纯状态展示。

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'

const hoisted = vi.hoisted(() => ({
  restart: vi.fn(),
  dismiss: vi.fn(),
  notice: null as null | { from: string; to: string; at: number; reason: string },
  downloadPercent: null as number | null,
  downloadBytes: 0,
  downloadTotalBytes: 0,
  downloadBytesPerSecond: 0,
  status: {
    supported: true,
    current: '0.1.93',
    kind: 'update' as 'update' | 'rollback',
    available: '0.1.94',
    ready: false,
    mandatory: false,
    requiresBootstrap: false,
    notes: null as string | null,
    size: 0,
    reason: 'downloading',
  },
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, string>) =>
    params ? `${key}(${Object.values(params).join(',')})` : key,
}))

vi.mock('@/hooks/use-update-ready', () => ({
  useUpdateReady: () => ({
    status: hoisted.status,
    restarting: false,
    restart: hoisted.restart,
    prepareRollback: vi.fn(),
    rollbackNotice: hoisted.notice,
    dismissRollbackNotice: hoisted.dismiss,
    downloadPercent: hoisted.downloadPercent,
    downloadBytes: hoisted.downloadBytes,
    downloadTotalBytes: hoisted.downloadTotalBytes,
    downloadBytesPerSecond: hoisted.downloadBytesPerSecond,
  }),
}))

import { UpdatePrompt } from '../UpdatePrompt'

afterEach(() => {
  cleanup()
  hoisted.restart.mockReset()
  hoisted.dismiss.mockReset()
  hoisted.notice = null
  hoisted.downloadPercent = null
  hoisted.downloadBytes = 0
  hoisted.downloadTotalBytes = 0
  hoisted.downloadBytesPerSecond = 0
  hoisted.status = {
    ...hoisted.status,
    kind: 'update',
    ready: false,
    requiresBootstrap: false,
    notes: null,
    size: 0,
  }
})

describe('UpdatePrompt：下载细进度条', () => {
  it('下载中（percent 有值、未 ready）渲染进度条、包体/速率/剩余时间和更新说明，且没有任何操作按钮', () => {
    hoisted.downloadPercent = 42
    hoisted.downloadBytes = 2_800_000
    hoisted.downloadTotalBytes = 6_363_750
    hoisted.downloadBytesPerSecond = 1_100_000
    hoisted.status = { ...hoisted.status, size: 6_363_750, notes: '优化启动速度与消息推送稳定性' }
    render(<UpdatePrompt />)
    expect(screen.getByTestId('update-download-progress')).toBeTruthy()
    expect(screen.getByText(/available/)).toBeTruthy()
    // 不打扰：进度条阶段没有可点按钮。
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    // 百分比、包体、速率、剩余时间同卡展示，不画假进度。
    expect(screen.getByText(/42%/)).toBeTruthy()
    expect(screen.getByText('2.7 MB / 6.1 MB · 1.0 MB/秒 · eta(00:03)')).toBeTruthy()
    expect(screen.getByText('优化启动速度与消息推送稳定性')).toBeTruthy()
  })

  it('ready 后进度条退场，只剩就绪胶囊（两块 UI 互斥）', () => {
    hoisted.downloadPercent = 100
    hoisted.status = { ...hoisted.status, ready: true }
    render(<UpdatePrompt />)
    expect(screen.queryByTestId('update-download-progress')).toBeNull()
    expect(screen.getByTestId('update-ready-pill')).toBeTruthy()
  })

  it('percent 为 null（下载事件未到）时不渲染进度条', () => {
    hoisted.downloadPercent = null
    render(<UpdatePrompt />)
    expect(screen.queryByTestId('update-download-progress')).toBeNull()
    expect(screen.queryByTestId('update-ready-pill')).toBeNull()
  })

  it('启动器太旧（requiresBootstrap）时不显示下载进度条', () => {
    hoisted.downloadPercent = 55
    hoisted.status = { ...hoisted.status, requiresBootstrap: true }
    render(<UpdatePrompt />)
    expect(screen.queryByTestId('update-download-progress')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
