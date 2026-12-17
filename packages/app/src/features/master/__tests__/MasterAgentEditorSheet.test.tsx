// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端智能体编辑器 UI 回归（2026-12-17）。
 *
 * 锁住 Web 对齐的两条主线：高级字段保存时全量带上（策略原值不丢），
 * 版本页能读历史并二次确认回滚。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { subscribeHostToast } from '@ihui/shared/utils/host-toast'

import { MasterAgentEditorSheet } from '../MasterAgentEditorSheet'
import type { MasterAgentDraftExtras, MasterAgentDraftSnapshot } from '../master-agents-types'

const LIGHT_SCHEME = 'light' as const

afterEach(cleanup)

const SNAPSHOT: MasterAgentDraftSnapshot = {
  version: 3,
  extras: {
    budget: { timeout_s: 90 },
    permissions: { sandbox: true },
    memoryPolicy: { keepTurns: 4 },
  },
  draft: {
    displayName: '内容策划',
    description: '写脚本',
    systemPrompt: '你是策划',
    model: 'ollama/qwen3.5:4b',
    temperature: '0.4',
    isDispatchable: true,
    role: 'custom',
    concurrency: '2',
    maxTurns: '12',
    permissionMode: '',
    memoryEnabled: true,
    tools: 'web_search',
    skills: 'pdf',
  },
}

describe('MasterAgentEditorSheet 高级字段与版本', () => {
  it('点角色后保存：高级字段与策略原值一起交给宿主', async () => {
    const loadDraft = vi.fn(async () => SNAPSHOT)
    const saveDraft = vi.fn(
      async (_id: string, _version: number, _draft: unknown, _extras?: MasterAgentDraftExtras) =>
        true,
    )
    const onSaved = vi.fn()
    const onClose = vi.fn()
    render(
      <MasterAgentEditorSheet
        visible
        colorScheme={LIGHT_SCHEME}
        definitionId="def-1"
        onClose={onClose}
        onSaved={onSaved}
        loadDraft={loadDraft}
        saveDraft={saveDraft}
      />,
    )

    await waitFor(() => expect(loadDraft).toHaveBeenCalledWith('def-1'))
    fireEvent.click(await screen.findByRole('button', { name: '角色 编码' }))
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(saveDraft).toHaveBeenCalledTimes(1))
    const [id, version, draft, extras] = saveDraft.mock.calls[0]
    expect(id).toBe('def-1')
    expect(version).toBe(3)
    expect(draft).toMatchObject({ role: 'coder', tools: 'web_search', skills: 'pdf' })
    expect(extras).toEqual(SNAPSHOT.extras)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('版本页读取历史，二次确认后按当前版本与目标版本回滚', async () => {
    const loadDraft = vi.fn(async () => SNAPSHOT)
    const saveDraft = vi.fn(async () => true)
    const loadVersions = vi.fn(async () => ({
      ok: true,
      items: [
        { version: 3, changeSummary: '改提示词', createdAt: '2026-12-17T01:00:00Z' },
        { version: 1, changeSummary: '初版', createdAt: '2026-12-15T01:00:00Z' },
      ],
    }))
    const rollbackDraft = vi.fn(async () => ({ ok: true }))
    const onSaved = vi.fn()
    const onClose = vi.fn()
    render(
      <MasterAgentEditorSheet
        visible
        colorScheme={LIGHT_SCHEME}
        definitionId="def-1"
        onClose={onClose}
        onSaved={onSaved}
        loadDraft={loadDraft}
        saveDraft={saveDraft}
        loadVersions={loadVersions}
        rollbackDraft={rollbackDraft}
      />,
    )

    await waitFor(() => expect(loadDraft).toHaveBeenCalled())
    fireEvent.click(await screen.findByRole('button', { name: '版本' }))
    await waitFor(() => expect(loadVersions).toHaveBeenCalledWith('def-1'))
    expect(await screen.findByText('v3 · 当前')).toBeTruthy()
    expect(screen.getByText('初版')).toBeTruthy()
    // 当前版本不给「回到这版」按钮，只有旧版本有
    expect(screen.getAllByRole('button', { name: /回到 v/ })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: '回到 v1' }))
    expect(screen.getByText('回到 v1？')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '确认回滚' }))

    await waitFor(() => expect(rollbackDraft).toHaveBeenCalledWith('def-1', 3, 1))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('回滚被审批拦下时留在版本页并亮出人话回执', async () => {
    const loadDraft = vi.fn(async () => SNAPSHOT)
    const loadVersions = vi.fn(async () => ({
      ok: true,
      items: [{ version: 1, changeSummary: '初版', createdAt: '2026-12-15T01:00:00Z' }],
    }))
    const rollbackDraft = vi.fn(async () => ({
      ok: false,
      requiresApproval: true,
      message: '这次回滚需要审批：回到对话里跟总管说一声，或在「待你确认」里处理。',
    }))
    const onSaved = vi.fn()
    render(
      <MasterAgentEditorSheet
        visible
        colorScheme={LIGHT_SCHEME}
        definitionId="def-1"
        onClose={vi.fn()}
        onSaved={onSaved}
        loadDraft={loadDraft}
        saveDraft={vi.fn(async () => true)}
        loadVersions={loadVersions}
        rollbackDraft={rollbackDraft}
      />,
    )

    await waitFor(() => expect(loadDraft).toHaveBeenCalled())
    fireEvent.click(await screen.findByRole('button', { name: '版本' }))
    fireEvent.click(await screen.findByRole('button', { name: '回到 v1' }))
    const toasts: Array<{ message: string; kind: string }> = []
    const unsubscribe = subscribeHostToast((message, kind) => {
      toasts.push({ message, kind })
    })
    try {
      fireEvent.click(screen.getByRole('button', { name: '确认回滚' }))

      await waitFor(() =>
        expect(toasts.some((x) => /这次回滚需要审批/.test(x.message) && x.kind === 'error')).toBe(
          true,
        ),
      )
      expect(onSaved).not.toHaveBeenCalled()
      expect(screen.queryByText('回到 v1？')).toBeNull()
    } finally {
      unsubscribe()
    }
  })
})
