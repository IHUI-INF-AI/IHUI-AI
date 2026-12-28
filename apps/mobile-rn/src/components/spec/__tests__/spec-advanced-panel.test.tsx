// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 高级工作流面板接线测试（2026-12-06）。
 *
 * 钉住四类动作确实调 Web 同一路由，且写操作必须经过预览/二次确认：
 *  ① 影响分析 body 带 proposedChanges，结果端内显示；
 *  ② 补丁先生成、再预览、再确认应用，缺预览不放开确认；
 *  ③ 评审提交后状态从 draft 切到 pending_review，并回写 spec；
 *  ④ 分支列表/创建/合并都走同一 workspace，合并需二次确认。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const impactMock = vi.fn()
const patchMock = vi.fn()
const previewMock = vi.fn()
const confirmMock = vi.fn()
const submitReviewMock = vi.fn()
const approveReviewMock = vi.fn()
const rejectReviewMock = vi.fn()
const branchesMock = vi.fn()
const createBranchMock = vi.fn()
const mergeBranchMock = vi.fn()
const abandonBranchMock = vi.fn()
const diffBranchMock = vi.fn()

vi.mock('@ihui/api-client', () => ({
  analyzeSpecImpact: (...args: unknown[]) => impactMock(...args),
  generateSpecPatch: (...args: unknown[]) => patchMock(...args),
  previewSpecPatch: (...args: unknown[]) => previewMock(...args),
  confirmSpecPatch: (...args: unknown[]) => confirmMock(...args),
  submitSpecReview: (...args: unknown[]) => submitReviewMock(...args),
  approveSpecReview: (...args: unknown[]) => approveReviewMock(...args),
  rejectSpecReview: (...args: unknown[]) => rejectReviewMock(...args),
  listSpecBranches: (...args: unknown[]) => branchesMock(...args),
  createSpecBranch: (...args: unknown[]) => createBranchMock(...args),
  mergeSpecBranch: (...args: unknown[]) => mergeBranchMock(...args),
  abandonSpecBranch: (...args: unknown[]) => abandonBranchMock(...args),
  diffSpecBranch: (...args: unknown[]) => diffBranchMock(...args),
}))

import { SpecAdvancedPanel } from '../SpecAdvancedPanel'

const t = (key: string): string => key

/**
 * 工具选择收进共享 CategoryMenu 后「选中某个工具」是**两步**,不是一步:
 *   ① 收起态只回显首项(「spec.impactAction」),输入区一律不渲染 —— `tool` 初值 null;
 *   ② 点触发器展开网格,再点目标项才算选中。
 * 以前是横排 chip 常驻,一步点得到;组件换了形态,用例必须按真实交互走,
 * 否则报的是「收起态没有输入框」,看起来像实现丢了功能。
 */
function openTool(label: string) {
  fireEvent.click(screen.getByRole('button', { name: 'spec.impactAction' }))
  // 面板里的目标项:面板在触发器之后挂载,取最后一个即 chip 本体(首个是触发器回显)
  const chips = screen.getAllByText(label)
  fireEvent.click(chips[chips.length - 1] as HTMLElement)
}

const SCOPE = { type: 'workspace' as const, path: undefined }
const BASE_SPEC = '---\nstatus: draft\n---\n# 规范\n\n内容'

function renderPanel(overrides: Partial<ComponentProps<typeof SpecAdvancedPanel>> = {}) {
  return render(
    <SpecAdvancedPanel
      t={t}
      workspacePath="/srv/workspaces/u1"
      scope={SCOPE}
      spec={BASE_SPEC}
      {...overrides}
    />,
  )
}

describe('SpecAdvancedPanel 高级工作流', () => {
  beforeEach(() => {
    impactMock.mockReset()
    patchMock.mockReset()
    previewMock.mockReset()
    confirmMock.mockReset()
    submitReviewMock.mockReset()
    approveReviewMock.mockReset()
    rejectReviewMock.mockReset()
    branchesMock.mockReset()
    createBranchMock.mockReset()
    mergeBranchMock.mockReset()
    abandonBranchMock.mockReset()
    diffBranchMock.mockReset()
    branchesMock.mockResolvedValue({ success: true, data: { branches: [] } })
  })

  it('① 影响分析带 proposedChanges，风险/文件/建议上屏', async () => {
    impactMock.mockResolvedValue({
      success: true,
      data: {
        affectedFiles: ['src/auth.ts'],
        affectedTests: ['src/auth.test.ts'],
        downstreamSpecs: [],
        riskLevel: 'medium',
        llmAnalysis: { summary: '会改鉴权入口', riskReason: '调用方较多' },
        recommendations: ['补回归测试'],
      },
    })
    renderPanel()
    openTool('spec.impactAction')
    fireEvent.change(screen.getByPlaceholderText('spec.impactPlaceholder'), {
      target: { value: '把登录改成手机号' },
    })
    fireEvent.click(screen.getByText('spec.impactRun'))
    await waitFor(() => expect(impactMock).toHaveBeenCalledTimes(1))
    expect(impactMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      proposedChanges: '把登录改成手机号',
    })
    expect(await screen.findByText(/src\/auth\.ts/)).toBeTruthy()
    expect(screen.getByText('spec.impactRisk')).toBeTruthy()
    expect(screen.getByText(/会改鉴权入口/)).toBeTruthy()
    expect(screen.getByText(/补回归测试/)).toBeTruthy()
  })

  it('② 补丁生成后先预览，确认应用前必须再点一次', async () => {
    patchMock.mockResolvedValue({
      success: true,
      data: {
        patch: 'diff --git a/src/auth.ts b/src/auth.ts',
        affectedFiles: ['src/auth.ts'],
        summary: '改鉴权',
      },
    })
    previewMock.mockResolvedValue({
      success: true,
      data: {
        files: [{ path: 'src/auth.ts', originalLines: 10, patchedLines: 12, status: 'modified' }],
      },
    })
    confirmMock.mockResolvedValue({
      success: true,
      data: { applied: ['src/auth.ts'], failed: [], backupDir: '/backup/spec' },
    })
    renderPanel()
    openTool('spec.applyAction')
    fireEvent.click(screen.getByText('spec.applyGenerate'))
    await waitFor(() => expect(patchMock).toHaveBeenCalledTimes(1))
    expect(patchMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      newSpec: BASE_SPEC,
    })
    expect(await screen.findByText(/spec\.applyPreviewModified/)).toBeTruthy()
    expect(previewMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      patch: 'diff --git a/src/auth.ts b/src/auth.ts',
      affectedFiles: ['src/auth.ts'],
    })
    fireEvent.click(screen.getByText('spec.applyConfirm'))
    expect(await screen.findByText('spec.applyConfirmHint')).toBeTruthy()
    fireEvent.click(screen.getByText('spec.applyConfirmYes'))
    await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1))
    expect(confirmMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      patch: 'diff --git a/src/auth.ts b/src/auth.ts',
      affectedFiles: ['src/auth.ts'],
    })
    expect(await screen.findByText(/spec\.applyApplied/)).toBeTruthy()
  })

  it('③ 评审提交把状态切到 pending_review，并回写 spec', async () => {
    const onSpecChange = vi.fn()
    submitReviewMock.mockResolvedValue({
      success: true,
      data: {
        spec: '---\nstatus: pending_review\n---\n# 规范',
        filePath: 'spec.md',
        status: 'pending_review',
      },
    })
    approveReviewMock.mockResolvedValue({
      success: true,
      data: {
        spec: '---\nstatus: approved\n---\n# 规范',
        filePath: 'spec.md',
        status: 'approved',
      },
    })
    renderPanel({ onSpecChange })
    openTool('spec.reviewAction')
    expect(screen.getByText('spec.reviewSubmit')).toBeTruthy()
    fireEvent.click(screen.getByText('spec.reviewSubmit'))
    await waitFor(() => expect(submitReviewMock).toHaveBeenCalledTimes(1))
    expect(submitReviewMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
    })
    expect(await screen.findByText('spec.reviewSubmitted')).toBeTruthy()
    expect(onSpecChange).toHaveBeenCalledWith('---\nstatus: pending_review\n---\n# 规范')
    fireEvent.click(screen.getByText('spec.reviewApprove'))
    await waitFor(() => expect(approveReviewMock).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('spec.reviewApproved')).toBeTruthy()
  })

  it('④ 分支列表/创建/合并都带同一 workspace，合并需确认', async () => {
    branchesMock.mockResolvedValue({
      success: true,
      data: {
        branches: [
          {
            specId: 'b1',
            name: 'feature-auth',
            baseVersion: 'latest',
            currentVersion: 'v2',
            createdAt: '2026-12-06T13:00:00.000Z',
            status: 'active',
          },
        ],
      },
    })
    createBranchMock.mockResolvedValue({
      success: true,
      data: {
        specId: 'b2',
        name: 'feature-pay',
        baseVersion: 'latest',
        currentVersion: 'v1',
        createdAt: '2026-12-06T13:10:00.000Z',
        status: 'active',
      },
    })
    mergeBranchMock.mockResolvedValue({
      success: true,
      data: { merged: true, conflicts: [], mergedContent: '# merged', branchName: 'feature-auth' },
    })
    diffBranchMock.mockResolvedValue({
      success: true,
      data: {
        diff: '@@ branch @@\n-old\n+new',
        addedLines: 1,
        removedLines: 1,
        branchName: 'feature-auth',
        specId: 'b1',
      },
    })
    renderPanel()
    openTool('spec.branchAction')
    expect(await screen.findByText('feature-auth')).toBeTruthy()
    expect(screen.getByText(/spec\.branchCurrent/)).toBeTruthy()
    fireEvent.click(screen.getByText('spec.branchDiff'))
    await waitFor(() => expect(diffBranchMock).toHaveBeenCalledTimes(1))
    expect(diffBranchMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      branchName: 'feature-auth',
    })
    expect(await screen.findByText(/@@ branch @@/)).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('spec.branchNamePlaceholder'), {
      target: { value: 'feature-pay' },
    })
    fireEvent.change(screen.getByPlaceholderText('spec.branchBaseVersionPlaceholder'), {
      target: { value: '2026-12-01T00:00:00.000Z' },
    })
    fireEvent.click(screen.getByText('spec.branchCreate'))
    await waitFor(() => expect(createBranchMock).toHaveBeenCalledTimes(1))
    expect(createBranchMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      branchName: 'feature-pay',
      baseVersion: '2026-12-01T00:00:00.000Z',
    })
    expect(await screen.findByText(/spec\.branchCreated/)).toBeTruthy()
    fireEvent.click(screen.getByText('spec.branchMerge'))
    expect(await screen.findByText('spec.branchMergeConfirm')).toBeTruthy()
    fireEvent.click(screen.getByText('spec.branchConfirmYes'))
    await waitFor(() => expect(mergeBranchMock).toHaveBeenCalledTimes(1))
    expect(mergeBranchMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      branchName: 'feature-auth',
    })
    expect(await screen.findByText('spec.branchMerged')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
