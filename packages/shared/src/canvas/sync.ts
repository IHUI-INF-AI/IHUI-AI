// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { CANVAS_POLL_INTERVAL_MS, CANVAS_SAVE_DEBOUNCE_MS } from './constants'
import { cloneCanvasData, serializeCanvasDocument, normalizeCanvasDocument } from './document'
import type { CanvasStore } from './store'
import type {
  CanvasDocument,
  CanvasProjectCreateInput,
  CanvasProjectRecord,
  CanvasProjectSaveInput,
  CanvasProjectSummary,
} from './types'

export interface CanvasSyncAdapter {
  listProjects(): Promise<CanvasProjectSummary[]>
  createProject(input: CanvasProjectCreateInput): Promise<CanvasProjectRecord>
  getProject(id: string): Promise<CanvasProjectRecord>
  saveProject(id: string, input: CanvasProjectSaveInput): Promise<CanvasProjectRecord>
  deleteProject(id: string): Promise<void>
}

export type CanvasSyncStatus = 'idle' | 'loading' | 'saving' | 'saved' | 'error' | 'conflict'

export interface CanvasSyncState {
  status: CanvasSyncStatus
  projects: CanvasProjectSummary[]
  currentProjectId: string | null
  currentVersion: number | null
  error: string | null
  lastSavedAt: string | null
  saving: boolean
  loading: boolean
  lastSyncedAt: string | null
}

export interface CanvasSyncOptions {
  debounceMs?: number
  pollIntervalMs?: number
}

export function errorStatusOf(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null
  const record = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } }
  const value = record.status ?? record.statusCode ?? record.response?.status
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; error?: unknown }
    if (typeof record.message === 'string' && record.message) return record.message
    if (typeof record.error === 'string' && record.error) return record.error
  }
  return fallback
}

/**
 * 画布云端同步控制器:防抖自动保存、乐观锁冲突处理、远端轮询拉取。
 * Web 与 RN 使用同一实现,适配器仅封装各自的 HTTP 客户端。
 */
export class CanvasSyncController {
  private state: CanvasSyncState = {
    status: 'idle',
    projects: [],
    currentProjectId: null,
    currentVersion: null,
    error: null,
    lastSavedAt: null,
    saving: false,
    loading: false,
    lastSyncedAt: null,
  }
  private listeners = new Set<() => void>()
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private started = false
  private unsubscribeStore: (() => void) | null = null
  private savingPromise: Promise<CanvasProjectRecord | null> | null = null
  private pollingPromise: Promise<boolean> | null = null
  private applyingRemote = false
  private readonly debounceMs: number
  private readonly pollIntervalMs: number

  constructor(
    private readonly store: CanvasStore,
    private readonly adapter: CanvasSyncAdapter,
    options: CanvasSyncOptions = {},
  ) {
    this.debounceMs = options.debounceMs ?? CANVAS_SAVE_DEBOUNCE_MS
    this.pollIntervalMs = options.pollIntervalMs ?? CANVAS_POLL_INTERVAL_MS
  }

  getState = (): CanvasSyncState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private setState(patch: Partial<CanvasSyncState>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  start(options: { autoPoll?: boolean; autoRefresh?: boolean } = {}): void {
    if (this.started) return
    this.started = true
    this.unsubscribeStore = this.store.subscribe(() => this.onStoreChange())
    if (options.autoPoll !== false && this.pollIntervalMs > 0) {
      this.pollTimer = setInterval(() => {
        void this.refreshFromServer()
      }, this.pollIntervalMs)
    }
    if (options.autoRefresh !== false) void this.refreshProjects()
  }

  dispose(): void {
    this.started = false
    this.clearSaveTimer()
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
    if (this.unsubscribeStore) {
      this.unsubscribeStore()
      this.unsubscribeStore = null
    }
  }

  private clearSaveTimer(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
  }

  private onStoreChange(): void {
    if (this.applyingRemote) return
    if (this.state.status === 'conflict') return
    if (!this.state.currentProjectId) return
    if (!this.store.getState().dirty) return
    this.scheduleSave()
  }

  scheduleSave(): void {
    this.clearSaveTimer()
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      void this.saveNow()
    }, this.debounceMs)
  }

  async refreshProjects(): Promise<CanvasProjectSummary[]> {
    try {
      const projects = await this.adapter.listProjects()
      this.setState({ projects })
      return projects
    } catch (error) {
      this.setState({ error: errorMessageOf(error, '加载画布列表失败') })
      return this.state.projects
    }
  }

  private upsertSummary(record: CanvasProjectRecord): void {
    const summary: CanvasProjectSummary = {
      id: record.id,
      title: record.title,
      nodeCount: record.nodes.length,
      edgeCount: record.edges.length,
      version: record.version,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
    const exists = this.state.projects.some((item) => item.id === record.id)
    const projects = exists
      ? this.state.projects.map((item) => (item.id === record.id ? summary : item))
      : [summary, ...this.state.projects]
    this.setState({ projects })
  }

  async createProject(titleArg?: string, documentArg?: CanvasDocument): Promise<CanvasProjectRecord> {
    this.clearSaveTimer()
    const document = normalizeCanvasDocument(documentArg ?? this.store.getState().doc)
    const title = (titleArg ?? document.title ?? '未命名画布').trim() || '未命名画布'
    this.setState({ status: 'saving', saving: true, error: null })
    try {
      const record = await this.adapter.createProject({ title, document })
      this.applyingRemote = true
      this.store.replaceDocument(record, { markClean: true, resetHistory: true })
      this.applyingRemote = false
      const now = new Date().toISOString()
      this.setState({
        status: 'saved',
        saving: false,
        loading: false,
        currentProjectId: record.id,
        currentVersion: record.version,
        lastSavedAt: record.updatedAt ?? now,
        lastSyncedAt: now,
        error: null,
      })
      this.upsertSummary(record)
      return record
    } catch (error) {
      this.applyingRemote = false
      this.setState({
        status: 'error',
        saving: false,
        error: errorMessageOf(error, '创建画布失败'),
      })
      throw error
    }
  }

  async openProject(projectId: string): Promise<CanvasProjectRecord | null> {
    this.clearSaveTimer()
    this.setState({ status: 'loading', loading: true, error: null })
    try {
      const record = await this.adapter.getProject(projectId)
      this.applyingRemote = true
      this.store.replaceDocument(record, { markClean: true, resetHistory: true })
      this.applyingRemote = false
      const now = new Date().toISOString()
      this.setState({
        status: 'saved',
        loading: false,
        saving: false,
        currentProjectId: record.id,
        currentVersion: record.version,
        lastSavedAt: record.updatedAt ?? now,
        lastSyncedAt: now,
        error: null,
      })
      this.upsertSummary(record)
      return record
    } catch (error) {
      this.applyingRemote = false
      this.setState({
        status: 'error',
        loading: false,
        error: errorMessageOf(error, '打开画布失败'),
      })
      return null
    }
  }

  /** 立即保存当前画布;并发调用复用同一趟请求,期间的新修改会在结束后再保存 */
  async saveNow(): Promise<CanvasProjectRecord | null> {
    this.clearSaveTimer()
    if (!this.state.currentProjectId) return null
    if (this.savingPromise) return this.savingPromise
    const projectId = this.state.currentProjectId
    const snapshot = cloneCanvasData(this.store.getState().doc)
    const baseVersion = this.state.currentVersion ?? undefined
    this.setState({ status: 'saving', saving: true, error: null })
    const run = async (): Promise<CanvasProjectRecord | null> => {
      try {
        const record = await this.adapter.saveProject(projectId, {
          title: snapshot.title,
          document: snapshot,
          baseVersion,
        })
        const now = new Date().toISOString()
        const unchanged = serializeCanvasDocument(this.store.getState().doc) === serializeCanvasDocument(snapshot)
        if (unchanged) {
          this.applyingRemote = true
          this.store.markClean()
          this.applyingRemote = false
        }
        this.setState({
          status: 'saved',
          saving: false,
          currentVersion: record.version,
          currentProjectId: this.state.currentProjectId === projectId ? projectId : this.state.currentProjectId,
          lastSavedAt: record.updatedAt ?? now,
          lastSyncedAt: now,
          error: null,
        })
        this.upsertSummary(record)
        return record
      } catch (error) {
        const status = errorStatusOf(error)
        if (status === 409) {
          this.setState({
            status: 'conflict',
            saving: false,
            error: '云端画布已有更新版本,请选择保留本地或采用云端版本',
          })
        } else {
          this.setState({
            status: 'error',
            saving: false,
            error: errorMessageOf(error, '保存画布失败'),
          })
        }
        return null
      } finally {
        this.savingPromise = null
      }
    }
    this.savingPromise = run()
    const result = await this.savingPromise
    if (result && this.state.status !== 'conflict' && this.store.getState().dirty) {
      this.scheduleSave()
    }
    return result
  }

  /** 拉取远端更新:本地干净才覆盖内容(保留本地视口,避免画面跳动);本地有改动时标记冲突 */
  async refreshFromServer(): Promise<boolean> {
    if (!this.started) return false
    const projectId = this.state.currentProjectId
    if (!projectId) return false
    if (this.pollingPromise) return this.pollingPromise
    if (this.savingPromise) return false
    const run = async (): Promise<boolean> => {
      try {
        const record = await this.adapter.getProject(projectId)
        if (this.state.currentProjectId !== projectId) return false
        if (this.state.currentVersion !== null && record.version <= this.state.currentVersion) return false
        if (this.store.getState().dirty) {
          this.setState({
            status: 'conflict',
            error: '其他端已更新画布,本地也有未保存修改,请选择保留本地或采用云端版本',
          })
          return false
        }
        this.applyingRemote = true
        const localViewport = this.store.getState().doc.viewport
        const merged: CanvasDocument = normalizeCanvasDocument({ ...record, viewport: localViewport })
        this.store.replaceDocument(merged, { markClean: true, resetHistory: true })
        this.applyingRemote = false
        const now = new Date().toISOString()
        this.setState({
          status: 'saved',
          currentVersion: record.version,
          lastSavedAt: record.updatedAt ?? now,
          lastSyncedAt: now,
          error: null,
        })
        this.upsertSummary(record)
        return true
      } catch (error) {
        if (errorStatusOf(error) === 404) {
          this.setState({
            currentProjectId: null,
            currentVersion: null,
            status: 'error',
            error: '画布已在其他端被删除',
          })
          return false
        }
        this.setState({ error: errorMessageOf(error, '同步画布失败') })
        return false
      } finally {
        this.pollingPromise = null
      }
    }
    this.pollingPromise = run()
    return this.pollingPromise
  }

  async deleteProject(projectId: string): Promise<boolean> {
    try {
      await this.adapter.deleteProject(projectId)
      const projects = this.state.projects.filter((item) => item.id !== projectId)
      if (this.state.currentProjectId === projectId) {
        this.clearSaveTimer()
        this.setState({
          projects,
          currentProjectId: null,
          currentVersion: null,
          status: 'idle',
          lastSavedAt: null,
          error: null,
        })
      } else {
        this.setState({ projects })
      }
      return true
    } catch (error) {
      this.setState({ error: errorMessageOf(error, '删除画布失败') })
      return false
    }
  }

  /** 冲突解决:保留本地并覆盖云端(以最新服务端版本作为基线重试保存) */
  async overwriteRemote(): Promise<CanvasProjectRecord | null> {
    if (!this.state.currentProjectId) return null
    this.clearSaveTimer()
    try {
      const latest = await this.adapter.getProject(this.state.currentProjectId)
      this.setState({ currentVersion: latest.version, status: 'idle', error: null })
    } catch (error) {
      this.setState({ status: 'error', error: errorMessageOf(error, '读取云端版本失败') })
      return null
    }
    return this.saveNow()
  }

  /** 冲突解决:放弃本地未保存修改,采用云端版本 */
  async adoptRemote(): Promise<CanvasProjectRecord | null> {
    const id = this.state.currentProjectId
    if (!id) return null
    this.clearSaveTimer()
    this.applyingRemote = true
    this.store.markClean()
    this.applyingRemote = false
    this.setState({ status: 'idle', error: null, currentVersion: null })
    return this.openProject(id)
  }

  /** 应用切回前台/页面重新可见时调用 */
  async handleFocus(): Promise<void> {
    await this.refreshFromServer()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
