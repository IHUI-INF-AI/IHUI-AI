// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 历史/加载/对比端点的 URL 与 body 形状闸(2026-12-06)。
// 真源 = apps/web/src/components/ai/spec-panel/useSpecHandlers.ts:
// 历史/加载用 query，参数名必须是 workspacePath/scopeType/scopePath/version；
// 对比用 POST body `{ scope, workspacePath }`。移动端复用同一路由，不能各写一套。
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../client.js', () => ({ fetchApi: vi.fn() }))

import { fetchApi } from '../client.js'
import {
  abandonSpecBranch,
  analyzeSpecImpact,
  approveSpecReview,
  confirmSpecPatch,
  createSpecBranch,
  diffSpec,
  diffSpecBranch,
  generateSpecPatch,
  generateSpecFromRequirement,
  getSpecPipelineStatus,
  getSpecWatchStatus,
  listSpecBranches,
  listSpecHistory,
  loadSpecVersion,
  mergeSpecBranch,
  previewSpecPatch,
  rejectSpecReview,
  rollbackSpecPipeline,
  runSpecFullPipeline,
  startSpecWatch,
  stopSpecWatch,
  submitSpecReview,
} from './spec'

const mockedFetchApi = vi.mocked(fetchApi)

beforeEach(() => {
  mockedFetchApi.mockReset()
})

describe('Spec 历史/加载/对比端点', () => {
  it('历史查询带 workspacePath/scopeType/scopePath', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { history: [] } })
    const query = new URLSearchParams({
      workspacePath: '/srv/workspaces/u1',
      scopeType: 'dir',
      scopePath: 'apps/web',
    }).toString()

    await listSpecHistory({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'dir', path: 'apps/web' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(`/api/spec/history?${query}`)
  })

  it('整个工作区不带空的 scopePath', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { history: [] } })

    await listSpecHistory({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(
      '/api/spec/history?workspacePath=%2Fsrv%2Fworkspaces%2Fu1&scopeType=workspace',
    )
  })

  it('加载指定版本时 version 单独编码，latest 也原样传', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: { spec: '# x', filePath: 'spec.md' } })
    const base = new URLSearchParams({
      workspacePath: '/srv/workspaces/u1',
      scopeType: 'file',
      scopePath: 'src/a b.ts',
    }).toString()

    await loadSpecVersion({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'file', path: 'src/a b.ts' },
      version: '2026-12-06T13:00:00.000Z',
    })

    expect(mockedFetchApi).toHaveBeenCalledWith(
      `/api/spec/load?${base}&version=${encodeURIComponent('2026-12-06T13:00:00.000Z')}`,
    )
  })

  it('对比 POST body 与 Web 同形', async () => {
    mockedFetchApi.mockResolvedValue({
      success: true,
      data: {
        oldSpec: '',
        newSpec: '# x',
        diff: '',
        addedLines: 0,
        removedLines: 0,
        changedFiles: [],
      },
    })

    await diffSpec({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'dir', path: 'apps/web' },
    })

    expect(mockedFetchApi).toHaveBeenCalledWith('/api/spec/diff', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope: { type: 'dir', path: 'apps/web' },
      }),
    })
  })
})

describe('Spec 高级工作流端点', () => {
  const scope = { type: 'dir' as const, path: 'apps/web' }

  it('补丁生成/预览/确认三个 body 与 Web 同形', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })
    const base = { workspacePath: '/srv/workspaces/u1', scope }

    await generateSpecPatch({ ...base, newSpec: '# 新规范' })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/apply', {
      method: 'POST',
      body: JSON.stringify({ ...base, newSpec: '# 新规范' }),
    })

    await previewSpecPatch({
      workspacePath: '/srv/workspaces/u1',
      patch: 'diff',
      affectedFiles: ['a.ts'],
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/apply/preview', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        patch: 'diff',
        affectedFiles: ['a.ts'],
      }),
    })

    await confirmSpecPatch({
      workspacePath: '/srv/workspaces/u1',
      patch: 'diff',
      affectedFiles: ['a.ts'],
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/apply/confirm', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        patch: 'diff',
        affectedFiles: ['a.ts'],
      }),
    })
  })

  it('评审提交/通过/拒绝都用 scope+workspace，拒绝可带 comment', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })
    const base = { workspacePath: '/srv/workspaces/u1', scope }

    await submitSpecReview(base)
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/review/submit', {
      method: 'POST',
      body: JSON.stringify(base),
    })

    await approveSpecReview(base)
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/review/approve', {
      method: 'POST',
      body: JSON.stringify(base),
    })

    await rejectSpecReview({ ...base, comment: '缺回归' })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/review/reject', {
      method: 'POST',
      body: JSON.stringify({ ...base, comment: '缺回归' }),
    })
  })

  it('影响分析带 proposedChanges，不夹带其他字段', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })

    await analyzeSpecImpact({
      workspacePath: '/srv/workspaces/u1',
      scope,
      proposedChanges: '改登录',
    })

    expect(mockedFetchApi).toHaveBeenCalledWith('/api/spec/impact-analysis', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope,
        proposedChanges: '改登录',
      }),
    })
  })

  it('分支列表只带 workspacePath；创建默认 baseVersion=latest；合并/废弃带 branchName', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })

    await listSpecBranches('/srv/workspaces/u1')
    expect(mockedFetchApi).toHaveBeenLastCalledWith(
      '/api/spec/branches?workspacePath=%2Fsrv%2Fworkspaces%2Fu1',
    )

    const branchQuery = new URLSearchParams({
      workspacePath: '/srv/workspaces/u1',
      scopeType: 'dir',
      scopePath: 'apps/web',
    }).toString()
    await diffSpecBranch({
      workspacePath: '/srv/workspaces/u1',
      scope,
      branchName: 'feature-auth',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith(
      `/api/spec/branch/diff?${branchQuery}&branchName=feature-auth`,
    )

    await createSpecBranch({
      workspacePath: '/srv/workspaces/u1',
      scope,
      branchName: 'feature-auth',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/branch', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope,
        branchName: 'feature-auth',
        baseVersion: 'latest',
      }),
    })

    await mergeSpecBranch({
      workspacePath: '/srv/workspaces/u1',
      scope,
      branchName: 'feature-auth',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/branch/merge', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope,
        branchName: 'feature-auth',
      }),
    })

    await abandonSpecBranch({
      workspacePath: '/srv/workspaces/u1',
      scope,
      branchName: 'feature-auth',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/branch/abandon', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope,
        branchName: 'feature-auth',
      }),
    })
  })

  it('需求生成只发 workspacePath/requirement/format，不夹带 scope', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })

    await generateSpecFromRequirement({
      workspacePath: '/srv/workspaces/u1',
      requirement: '登录页增加找回密码',
      format: 'markdown',
    })

    expect(mockedFetchApi).toHaveBeenCalledWith('/api/spec/generate-from-requirement', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        requirement: '登录页增加找回密码',
        format: 'markdown',
      }),
    })
  })

  it('全流程默认不自动提交，状态与回滚走各自路由', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })

    await runSpecFullPipeline({
      workspacePath: '/srv/workspaces/u1',
      scope,
      newSpec: '# 新规范',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/full-pipeline', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        scope,
        newSpec: '# 新规范',
        autoCommit: false,
      }),
      timeoutMs: 15 * 60 * 1000,
    })

    await getSpecPipelineStatus({
      workspacePath: '/srv/workspaces/u1',
      scope,
      pipelineId: 'abc12345',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith(
      '/api/spec/pipeline-status?workspacePath=%2Fsrv%2Fworkspaces%2Fu1&scopeType=dir&scopePath=apps%2Fweb&pipelineId=abc12345',
    )

    await rollbackSpecPipeline({
      workspacePath: '/srv/workspaces/u1',
      backupDir: '.ihui-agent/specs/backups/abc12345',
    })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/pipeline-rollback', {
      method: 'POST',
      body: JSON.stringify({
        workspacePath: '/srv/workspaces/u1',
        backupDir: '.ihui-agent/specs/backups/abc12345',
      }),
    })
  })

  it('文件监听启动/停止/状态走各自路由', async () => {
    mockedFetchApi.mockResolvedValue({ success: true, data: {} })

    await startSpecWatch({ workspacePath: '/srv/workspaces/u1', scope })
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/watch/start', {
      method: 'POST',
      body: JSON.stringify({ workspacePath: '/srv/workspaces/u1', scope }),
    })

    await stopSpecWatch('watch-1')
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/watch/stop', {
      method: 'POST',
      body: JSON.stringify({ watchId: 'watch-1' }),
    })

    await getSpecWatchStatus()
    expect(mockedFetchApi).toHaveBeenLastCalledWith('/api/spec/watch/status')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
