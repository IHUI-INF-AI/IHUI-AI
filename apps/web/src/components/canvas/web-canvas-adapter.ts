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

interface WebCanvasSyncAdapter extends CanvasSyncAdapter {
  activateProject(id: string): Promise<string | null>
  getActiveProjectId(): Promise<string | null>
}

/**
 * Web 侧的无限画布同步适配器:只负责 HTTP,重试/防抖/冲突/轮询全在 shared 的 CanvasSyncController。
 */
type CanvasAdapterKey =
  | 'adapterActivateFailed'
  | 'adapterActiveFailed'
  | 'adapterListFailed'
  | 'adapterCreateFailed'
  | 'adapterOpenFailed'
  | 'adapterSaveFailed'
  | 'adapterDeleteFailed'

export type CanvasAdapterTranslate = (key: CanvasAdapterKey) => string

export function createWebCanvasSyncAdapter(translate: CanvasAdapterTranslate): WebCanvasSyncAdapter {
  return {
  async activateProject(id: string): Promise<string | null> {
    const data = await apiOrThrow<{ activeProjectId?: string | null }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}/active`,
      { method: 'POST', fallbackError: translate('adapterActivateFailed') },
    )
    return data.activeProjectId ?? null
  },

  async getActiveProjectId(): Promise<string | null> {
    const data = await apiOrThrow<{ activeProjectId?: string | null }>(
      '/api/agent-canvas/projects/active',
      { fallbackError: translate('adapterActiveFailed') },
    )
    return data.activeProjectId ?? null
  },
  async listProjects(): Promise<CanvasProjectSummary[]> {
    const data = await apiOrThrow<{ projects: CanvasProjectSummary[] }>('/api/agent-canvas/projects', {
      fallbackError: translate('adapterListFailed'),
    })
    return Array.isArray(data.projects) ? data.projects : []
  },

  async createProject(input: CanvasProjectCreateInput): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>('/api/agent-canvas/projects', {
      method: 'POST',
      body: JSON.stringify(input),
      fallbackError: translate('adapterCreateFailed'),
    })
    return data.project
  },

  async getProject(id: string): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}`,
      { fallbackError: translate('adapterOpenFailed') },
    )
    return data.project
  },

  async saveProject(id: string, input: CanvasProjectSaveInput): Promise<CanvasProjectRecord> {
    const data = await apiOrThrow<{ project: CanvasProjectRecord }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
        fallbackError: translate('adapterSaveFailed'),
      },
    )
    return data.project
  },

  async deleteProject(id: string): Promise<void> {
    await apiOrThrow<{ deleted: boolean }>(`/api/agent-canvas/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      fallbackError: translate('adapterDeleteFailed'),
    })
  },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠