// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type {
  CanvasProjectCreateInput,
  CanvasProjectRecord,
  CanvasProjectSaveInput,
  CanvasProjectSummary,
  CanvasSyncAdapter,
} from '@ihui/shared/canvas'
import { apiOrThrow } from '@/lib/api'

export interface WebCanvasSyncAdapter extends CanvasSyncAdapter {
  activateProject(id: string): Promise<string | null>
  getActiveProjectId(): Promise<string | null>
}

/**
 * Web 侧的无限画布同步适配器:只负责 HTTP,重试/防抖/冲突/轮询全在 shared 的 CanvasSyncController。
 */
export const webCanvasSyncAdapter: WebCanvasSyncAdapter = {
  async activateProject(id: string): Promise<string | null> {
    const data = await apiOrThrow<{ activeProjectId?: string | null }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}/active`,
      { method: 'POST', fallbackError: '同步当前画布失败' },
    )
    return data.activeProjectId ?? null
  },

  async getActiveProjectId(): Promise<string | null> {
    const data = await apiOrThrow<{ activeProjectId?: string | null }>(
      '/api/agent-canvas/projects/active',
      { fallbackError: '读取当前画布失败' },
    )
    return data.activeProjectId ?? null
  },
  async listProjects(): Promise<CanvasProjectSummary[]> {
    const data = await apiOrThrow<{ projects: CanvasProjectSummary[] }>('/api/agent-canvas/projects', {
      fallbackError: '加载画布列表失败',
    })
    return Array.isArray(data.projects) ? data.projects : []
  },

  async createProject(input: CanvasProjectCreateInput): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>('/api/agent-canvas/projects', {
      method: 'POST',
      body: JSON.stringify(input),
      fallbackError: '创建画布失败',
    })
    return data.project
  },

  async getProject(id: string): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}`,
      { fallbackError: '打开画布失败' },
    )
    return data.project
  },

  async saveProject(id: string, input: CanvasProjectSaveInput): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
        fallbackError: '保存画布失败',
      },
    )
    return data.project
  },

  async deleteProject(id: string): Promise<void> {
    await apiOrThrow<{ deleted: boolean }>(`/api/agent-canvas/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      fallbackError: '删除画布失败',
    })
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
