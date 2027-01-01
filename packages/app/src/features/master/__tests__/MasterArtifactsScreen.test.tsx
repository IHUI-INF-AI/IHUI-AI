// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { subscribeHostToast } from '@ihui/shared/utils/host-toast'

import { MasterArtifactsScreen, type MasterArtifactsScreenProps } from '../MasterArtifactsScreen'
import type { MasterArtifactView } from '../use-master-artifacts'

const TEXTS: Record<string, string> = {
  'masterArtifacts.title': '这次对话的产物',
  'masterArtifacts.summary': '{count} 个产物',
  'masterArtifacts.summaryWithRuns': '{count} 个产物 · {runs} 次运行',
  'masterArtifacts.refresh': '刷新',
  'masterArtifacts.empty': '这次对话还没有产物',
  'masterArtifacts.emptyHint': '在对话里让总管交付文件，产物会出现在这里',
  'masterArtifacts.noSession': '先跟总管聊一句',
  'masterArtifacts.noSessionHint': '产物跟着对话产生，开始新对话后这里会自动更新',
  'masterArtifacts.loadFailed': '产物没取回来，检查网络后重试',
  'masterArtifacts.open': '打开',
  'masterArtifacts.openFailed': '这个产物暂时打不开，请重试或下载后查看。',
  'masterArtifacts.draft': '草稿',
  'masterArtifacts.published': '已发布',
  'masterArtifacts.byAgent': '由 {name} 产出',
  'masterArtifacts.updated': '更新于 {time}',
  'masterArtifacts.version': '第 {version} 版',
  'masterArtifacts.kindFile': '文件',
  'masterArtifacts.kindDocument': '文档',
  'masterArtifacts.kindReport': '报告',
  'masterArtifacts.kindImage': '图片',
  'masterArtifacts.kindTable': '表格',
  'masterArtifacts.kindSlides': '幻灯片',
}

function t(key: string, values?: Record<string, unknown>): string {
  const template = TEXTS[key] ?? key
  if (!values) return template
  return Object.entries(values).reduce(
    (acc, [name, value]) => acc.replaceAll(`{${name}}`, String(value)),
    template,
  )
}

const artifact: MasterArtifactView = {
  id: 'art-1',
  kind: 'report',
  name: '12月第一周运营复盘.md',
  version: 2,
  createdAt: '2026-12-09T02:00:00.000Z',
  updatedAt: '2026-12-09T03:20:00.000Z',
  status: 'published',
  agentName: '运营分析助手',
  runId: 'run-1',
}

const LIGHT_SCHEME = 'light' as const

function renderScreen(overrides: Partial<MasterArtifactsScreenProps> = {}) {
  return render(
    <MasterArtifactsScreen t={t} colorScheme={LIGHT_SCHEME} items={[]} hasSession {...overrides} />,
  )
}

afterEach(cleanup)

describe('MasterArtifactsScreen', () => {
  it('列出产物：名字、类型、产出者、版本、状态都在卡上', () => {
    renderScreen({ items: [artifact], runCount: 2 })

    expect(screen.getByText('12月第一周运营复盘.md')).toBeTruthy()
    expect(screen.getByText('报告')).toBeTruthy()
    expect(screen.getByText('已发布')).toBeTruthy()
    expect(screen.getByText(/由 运营分析助手 产出/)).toBeTruthy()
    expect(screen.getByText('第 2 版')).toBeTruthy()
    expect(screen.getByText('1 个产物 · 2 次运行')).toBeTruthy()
  })

  it('点「打开」把这条产物交回宿主', () => {
    const onOpenArtifact = vi.fn()
    renderScreen({ items: [artifact], onOpenArtifact })

    fireEvent.click(screen.getByRole('button', { name: '打开 12月第一周运营复盘.md' }))
    expect(onOpenArtifact).toHaveBeenCalledTimes(1)
    expect(onOpenArtifact.mock.calls[0]?.[0]).toMatchObject({ id: 'art-1', kind: 'report' })
  })

  it('还没开始对话 → 引导先聊一句；已有对话但没产物 → 说这次还没有', () => {
    renderScreen({ hasSession: false })
    expect(screen.getByText('先跟总管聊一句')).toBeTruthy()

    cleanup()
    renderScreen({ hasSession: true })
    expect(screen.getByText('这次对话还没有产物')).toBeTruthy()
    expect(screen.getByText('在对话里让总管交付文件，产物会出现在这里')).toBeTruthy()
  })

  it('读取失败给重试，不拿空态冒充"没有产物"', () => {
    const onRefresh = vi.fn()
    renderScreen({ error: 'load-failed', onRefresh })

    expect(screen.getByText('产物没取回来，检查网络后重试')).toBeTruthy()
    expect(screen.queryByText('这次对话还没有产物')).toBeNull()
    expect(screen.getByRole('button', { name: '刷新' })).toBeTruthy()
  })

  it('打开失败走统一顶部错误弹窗，不在屏内自绘错误条', async () => {
    const onOpenArtifact = vi.fn(async () => {
      throw new Error('no-reader')
    })
    const toasts: Array<{ message: string; kind: string }> = []
    const unsubscribe = subscribeHostToast((message, kind) => {
      toasts.push({ message, kind })
    })
    try {
      renderScreen({ items: [artifact], onOpenArtifact })

      fireEvent.click(screen.getByRole('button', { name: '打开 12月第一周运营复盘.md' }))
      await waitFor(() =>
        expect(
          toasts.some((x) => x.message.includes('这个产物暂时打不开') && x.kind === 'error'),
        ).toBe(true),
      )
      expect(screen.queryByText('这个产物暂时打不开，请重试或下载后查看。')).toBeNull()
    } finally {
      unsubscribe()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
