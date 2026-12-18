// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作区「上传失败修复计划」构造器(2026-12-06,O45 第二消费点)。
 *
 * 纯函数:执行动作全部由宿主注入,本模块不 fetch、不读 store,三端可共用。
 * 顺序固定为「重载列表 → 原样重传 → 刷新列表」;重传成功而刷新失败时,
 * 回滚按新文件 id 删除刚传上去的半截文件,不把垃圾留在项目里。
 */
import type { AiAssistPlan } from '@ihui/types/ai-assist'

export interface WorkspaceUploadRetryLabels {
  title: string
  reload: string
  reupload: (name: string) => string
  refresh: string
}

export interface WorkspaceUploadRetryDeps {
  planId: string
  assetName: string
  labels: WorkspaceUploadRetryLabels
  /** 返回 false 表示列表重载失败(计划要停在这一步,不能假装成功) */
  reloadFiles: () => Promise<boolean>
  reloadProject: () => Promise<void>
  uploadAsset: () => Promise<{ ok: boolean; fileId: string | null }>
  deleteFile: (fileId: string) => Promise<void>
}

export function buildWorkspaceUploadRetryPlan(deps: WorkspaceUploadRetryDeps): AiAssistPlan {
  const { planId, assetName, labels, reloadFiles, reloadProject, uploadAsset, deleteFile } = deps
  // 只有本次计划里新传成功的文件才可回滚;历史文件一律不碰
  let uploadedFileId: string | null = null

  const reload = async () => {
    const ok = await reloadFiles()
    if (!ok) throw new Error('reload files failed')
  }

  return {
    id: planId,
    title: labels.title,
    steps: [
      {
        id: 'reload-files',
        kind: 'read',
        label: labels.reload,
        run: reload,
      },
      {
        id: 'reupload',
        kind: 'write',
        label: labels.reupload(assetName),
        run: async () => {
          const result = await uploadAsset()
          if (!result.ok) throw new Error('reupload failed')
          uploadedFileId = result.fileId
        },
        rollback: async () => {
          if (!uploadedFileId) return
          await deleteFile(uploadedFileId)
        },
      },
      {
        id: 'refresh-files',
        kind: 'read',
        label: labels.refresh,
        run: async () => {
          const ok = await reloadFiles()
          await reloadProject()
          if (!ok) throw new Error('refresh files failed')
        },
      },
    ],
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
