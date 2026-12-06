// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 上传失败修复计划的执行语义锁(2026-12-06,O45 第二消费点)。
// 三种断点各钉一次:读失败不上传、写失败不刷新、刷新失败按新文件 id 回滚删除。
import { describe, expect, it } from 'vitest'
import { runAiAssistPlan } from '@ihui/types/ai-assist'
import { buildWorkspaceUploadRetryPlan } from '../src/features/ai-workspace/upload-retry-plan'

const labels = {
  title: '上传失败修复计划',
  reload: '重载文件列表',
  reupload: (name: string) => `重新上传「${name}」`,
  refresh: '刷新文件列表',
}

function makeDeps(overrides: Partial<Parameters<typeof buildWorkspaceUploadRetryPlan>[0]> = {}) {
  const calls: string[] = []
  const deleted: string[] = []
  const deps: Parameters<typeof buildWorkspaceUploadRetryPlan>[0] = {
    planId: 'p1',
    assetName: 'a.png',
    labels,
    reloadFiles: async () => {
      calls.push('reload')
      return true
    },
    reloadProject: async () => {
      calls.push('project')
    },
    uploadAsset: async () => {
      calls.push('upload')
      return { ok: true, fileId: 'new-file-1' }
    },
    deleteFile: async (fileId) => {
      deleted.push(fileId)
    },
    ...overrides,
  }
  return { deps, calls, deleted }
}

describe('buildWorkspaceUploadRetryPlan', () => {
  it('顺序执行 重载 → 重传 → 刷新+项目重拉,不触发回滚', async () => {
    const { deps, calls, deleted } = makeDeps()
    const plan = buildWorkspaceUploadRetryPlan(deps)
    expect(plan.steps.map((step) => step.id)).toEqual(['reload-files', 'reupload', 'refresh-files'])
    expect(plan.steps.map((step) => step.kind)).toEqual(['read', 'write', 'read'])

    const result = await runAiAssistPlan(plan)
    expect(result.status).toBe('done')
    expect(calls).toEqual(['reload', 'upload', 'reload', 'project'])
    expect(deleted).toEqual([])
  })

  it('列表重载失败时不上传,计划停在第一步', async () => {
    const { deps, calls } = makeDeps({ reloadFiles: async () => false })
    const result = await runAiAssistPlan(buildWorkspaceUploadRetryPlan(deps))
    expect(result.failedStepId).toBe('reload-files')
    expect(result.steps[0]?.state).toBe('failed')
    expect(calls).toEqual([])
  })

  it('重传失败时不再刷新,也不回滚历史文件', async () => {
    const { deps, calls, deleted } = makeDeps({
      uploadAsset: async () => {
        calls.push('upload')
        return { ok: false, fileId: null }
      },
    })
    const result = await runAiAssistPlan(buildWorkspaceUploadRetryPlan(deps))
    expect(result.failedStepId).toBe('reupload')
    expect(calls).toEqual(['reload', 'upload'])
    expect(deleted).toEqual([])
  })

  it('重传成功而刷新失败时,按新文件 id 回滚删除', async () => {
    let reloadCount = 0
    const { deps, deleted } = makeDeps({
      reloadFiles: async () => {
        reloadCount++
        return reloadCount === 1
      },
    })
    const result = await runAiAssistPlan(buildWorkspaceUploadRetryPlan(deps))
    expect(result.status).toBe('rolled-back')
    expect(deleted).toEqual(['new-file-1'])
    expect(result.steps).toEqual([
      { id: 'reload-files', state: 'done' },
      { id: 'reupload', state: 'rolled-back' },
      { id: 'refresh-files', state: 'failed' },
    ])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
