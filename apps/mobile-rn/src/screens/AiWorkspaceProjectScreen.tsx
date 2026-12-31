// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import * as DocumentPicker from '@/platform/document-picker'
import { File, Paths } from '@/platform/fs'
import { convertOfficeToEditableCopy, fetchApi, fetchWorkspaceFileBytes } from '@ihui/api-client'
import {
  apiFailureToText,
  EDITABLE_COPY_TARGET_EXTS,
  fileExtOf,
  toFriendlyOr,
} from '@ihui/shared/utils'
import * as FileSystem from 'expo-file-system/legacy'
import { createBoardDoc, serializeBoard } from '@ihui/shared/utils/board-model'
import { createBitableDoc, serializeBitable } from '@ihui/shared/utils/bitable-model'
import { createMindNoteDoc, serializeMindNote } from '@ihui/shared/utils/mindnote-model'
import type { AiAssistPlan } from '@ihui/types/ai-assist'
import {
  AiPlanCard,
  AiWorkspaceProjectScreen as SharedAiWorkspaceProjectScreen,
  buildWorkspaceUploadRetryPlan,
  type AiWorkspaceConvertResult,
  type AiWorkspaceFile,
  type AiWorkspaceMember,
  type AiWorkspaceProject,
} from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useShare } from '../share/share-service'

/**
 * 路由参数就地声明：`RootNavigator.tsx` 的 `RootStackParamList` 登记属于本屏的共享文件补丁
 * （见 crossend-reg-AiWorkspaceProjectScreen.md 的 (b2)），本切片不得改那支文件。
 * 在补丁落盘前若直接 `RouteProp<RootStackParamList, 'AiWorkspaceProject'>`，隔离 typecheck 会
 * 报 TS2344；故这里用局部 ParamList，补丁落盘后行为等价。
 */
type AiWorkspaceProjectRouteParams = { id: string }
type Route = RouteProp<{ AiWorkspaceProject: AiWorkspaceProjectRouteParams }, 'AiWorkspaceProject'>

/** 选中的待上传文件（只留上传必需三字段，失败后重试仍可用） */
type PickedUploadAsset = { uri: string; name?: string; mimeType?: string }

/** 后端 `serializeProject` 的裸行（额外容错 `members` —— 现网没有，未来加了也不炸） */
interface RawProject {
  id?: string | number | null
  name?: string | null
  description?: string | null
  status?: number | null
  fileCount?: number | null
  memberCount?: number | null
  members?: RawMember[] | null
  createdAt?: string | null
  updatedAt?: string | null
}

interface RawMember {
  id?: string | number | null
  name?: string | null
  nickname?: string | null
  role?: string | null
}

/** 后端 `serializeFile` 的裸行（size 是 number；防御 bigint/字符串形态） */
interface RawFile {
  id?: string | number | null
  name?: string | null
  size?: number | string | null
  mimeType?: string | null
  createdAt?: string | null
}

/**
 * 两种回包形态都认：`{ project }`（apps/api/src/routes/workspace.ts:264-280 现网实回）
 * 与直接的项目对象（未来若改直出）。取不到就 null —— 由共享屏渲染「项目不存在」。
 */
interface ProjectPayload {
  project?: RawProject | null
  members?: RawMember[] | null
}

interface FilesPayload {
  files?: RawFile[] | null
}

interface ConvertPayload {
  markdown?: string | null
  fileName?: string | null
}

/** 任务列表回包：GET /api/workspace/agent/tasks → { tasks: Record<string, RawTask> } */
interface RawTask {
  taskId?: string | null
  goal?: string | null
  status?: string | null
  model?: string | null
}

interface TasksPayload {
  tasks?: Record<string, RawTask> | null
}

type WorkspaceTaskItem = {
  id: string
  title: string
  status?: string | null
  priority?: string | null
  assignee?: string | null
}

const TASK_STATUS_TEXT: Record<string, string> = {
  running: '进行中',
  completed: '已完成',
  failed: '失败',
  canceled: '已取消',
}

function toStr(value: string | number | null | undefined): string {
  return value === undefined || value === null ? '' : String(value)
}

function toNum(value: number | string | null | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

/** 裸行 → 屏形状；id 与 name 全空视为没有这条数据（不塞一个空壳卡片） */
function normalizeProject(raw: RawProject | null | undefined): AiWorkspaceProject | null {
  if (!raw || typeof raw !== 'object') return null
  const id = toStr(raw.id)
  const name = typeof raw.name === 'string' ? raw.name : ''
  if (!id && !name) return null
  return {
    id,
    name,
    description: raw.description ?? null,
    status: toNum(raw.status),
    fileCount: toNum(raw.fileCount),
    memberCount: toNum(raw.memberCount),
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  }
}

function normalizeMembers(raw: RawMember[] | null | undefined): AiWorkspaceMember[] {
  if (!Array.isArray(raw)) return []
  const rows: AiWorkspaceMember[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const id = toStr(item.id)
    const name = item.name ?? item.nickname ?? ''
    if (!id && !name) continue
    rows.push({ id: id || name, name, role: item.role ?? null })
  }
  return rows
}

function normalizeFiles(raw: RawFile[] | null | undefined): AiWorkspaceFile[] {
  if (!Array.isArray(raw)) return []
  const rows: AiWorkspaceFile[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const id = toStr(item.id)
    if (!id) continue
    rows.push({
      id,
      name: typeof item.name === 'string' ? item.name : '',
      size: toNum(item.size),
      mimeType: item.mimeType ?? null,
      createdAt: item.createdAt ?? null,
    })
  }
  return rows
}

/**
 * AI 工作台项目详情 —— RN 宿主壳，对齐 web `/workspace/[id]`。
 *
 * 取数与三个会改服务端状态的动作（上传 / 删除 / 转 Markdown）在此，渲染全在共享屏
 * `@ihui/rn-app` 的 AiWorkspaceProjectScreen。与 RN 既有 `WorkspaceScreen`
 * （app 内的本地工作区列表 + 权限页，走 @ihui/api-client/endpoints/workspace）**不同物**，
 * 互不复用也不覆盖。
 *
 * 端点（apps/api/src/routes/workspace.ts / files.ts 实测）：
 * - `GET  /api/workspace/projects/:id`         → `{ project }`
 * - `GET  /api/workspace/projects/:id/files`   → `{ files }`
 * - `POST /api/workspace/projects/:id/files`   → multipart，`{ file }`（上传走 FormData 透传）
 * - `DELETE /api/workspace/files/:id`          → 软删除，`{ deleted }`
 * - `POST /api/files/:id/convert-markdown`     → `{ markdown, fileName }`，失败 422 + 具体原因
 *
 * 成员 / 任务：任务读取 `GET /api/workspace/agent/tasks`（与 Web 项目详情 AI 面板同一数据源），
 * 不搬 mock、不编数据；成员无后端端点时为空数组，由共享屏渲染空态。
 */
export function AiWorkspaceProjectScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const route = useRoute<Route>()
  const navigation = useNavigation()
  const { id } = route.params

  const [project, setProject] = useState<AiWorkspaceProject | null>(null)
  const [members, setMembers] = useState<AiWorkspaceMember[]>([])
  const [files, setFiles] = useState<AiWorkspaceFile[]>([])
  const [tasks, setTasks] = useState<WorkspaceTaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filesLoading, setFilesLoading] = useState(true)
  const [filesError, setFilesError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  /** 上传失败后生成的三步修复计划；执行回执留在卡上，下一次手动上传才收起 */
  const [uploadRetryPlan, setUploadRetryPlan] = useState<AiAssistPlan | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [removingFileId, setRemovingFileId] = useState<string | null>(null)
  const [convertingFileId, setConvertingFileId] = useState<string | null>(null)
  const [convertError, setConvertError] = useState('')
  const [convertResult, setConvertResult] = useState<AiWorkspaceConvertResult | null>(null)
  const [editableCopyFileId, setEditableCopyFileId] = useState<string | null>(null)
  const [editableCopyError, setEditableCopyError] = useState('')
  const share = useShare()

  const loadProject = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<ProjectPayload>(
        `/api/workspace/projects/${encodeURIComponent(id)}`,
      )
      if (!res.success) {
        setProject(null)
        setMembers([])
        setError(apiFailureToText(res, t('aiWorkspace.loadFailed')))
        return
      }
      const data = res.data
      // `{ project }` 是现网形态；`data` 直接是项目对象时也能读（防御性归一）
      const raw = data?.project ?? (data as RawProject | undefined)
      setProject(normalizeProject(raw))
      setMembers(normalizeMembers(data?.members ?? (raw as RawProject | undefined)?.members))
    } catch {
      setProject(null)
      setMembers([])
      setError(t('aiWorkspace.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [id, t])

  const loadFiles = useCallback(async (): Promise<boolean> => {
    setFilesLoading(true)
    setFilesError('')
    try {
      const res = await fetchApi<FilesPayload>(
        `/api/workspace/projects/${encodeURIComponent(id)}/files`,
      )
      if (!res.success) {
        setFiles([])
        setFilesError(apiFailureToText(res, t('aiWorkspace.filesLoadFailed')))
        return false
      }
      const data = res.data
      const raw = data?.files ?? (Array.isArray(data) ? data : null)
      setFiles(normalizeFiles(raw))
      return true
    } catch {
      setFiles([])
      setFilesError(t('aiWorkspace.filesLoadFailed'))
      return false
    } finally {
      setFilesLoading(false)
    }
  }, [id, t])

  const loadTasks = useCallback(async () => {
    try {
      const res = await fetchApi<TasksPayload>('/api/workspace/agent/tasks')
      if (!res.success || !res.data?.tasks) {
        setTasks([])
        return
      }
      const rows: WorkspaceTaskItem[] = []
      for (const [key, raw] of Object.entries(res.data.tasks)) {
        if (!raw || typeof raw !== 'object') continue
        const id = toStr(raw.taskId) || key
        const title = typeof raw.goal === 'string' ? raw.goal.trim() : ''
        if (!id || !title) continue
        const rawStatus = typeof raw.status === 'string' ? raw.status : ''
        rows.push({
          id,
          title,
          status: rawStatus ? (TASK_STATUS_TEXT[rawStatus] ?? rawStatus) : null,
          priority: null,
          assignee: null,
        })
      }
      setTasks(rows)
    } catch {
      setTasks([])
    }
  }, [])

  useEffect(() => {
    void loadProject()
    void loadFiles()
    void loadTasks()
  }, [loadFiles, loadProject, loadTasks])

  /** 上传一枚已选文件；成功返回新文件 id（计划第三步失败时据此回滚删除） */
  const uploadAsset = useCallback(
    async (asset: PickedUploadAsset): Promise<{ ok: boolean; fileId: string | null }> => {
      setUploading(true)
      setUploadError('')
      try {
        const formData = new FormData()
        // RN FormData 的文件部分是 { uri, type, name } 对象；标准库 append 签名不含该形态，
        // 用 as never 绕过（平台特性，非 any 兜底，与 ConversationImportScreen 同口径）。
        formData.append('file', {
          uri: asset.uri,
          type: asset.mimeType ?? 'application/octet-stream',
          name: asset.name ?? `file-${Date.now()}`,
        } as never)
        const res = await fetchApi<{ file?: { id?: string | number | null } | null }>(
          `/api/workspace/projects/${encodeURIComponent(id)}/files`,
          { method: 'POST', body: formData, timeoutMs: 120_000 },
        )
        if (!res.success) {
          setUploadError(apiFailureToText(res, t('aiWorkspace.uploadFailed')))
          return { ok: false, fileId: null }
        }
        // 文件数变了 ⇒ 项目头的 fileCount 也要重拉（web 同时失效 projects / files 两条 query）
        await Promise.all([loadFiles(), loadProject()])
        const fileId = res.data?.file?.id
        return { ok: true, fileId: fileId === undefined || fileId === null ? null : String(fileId) }
      } catch {
        setUploadError(t('aiWorkspace.uploadFailed'))
        return { ok: false, fileId: null }
      } finally {
        setUploading(false)
      }
    },
    [id, loadFiles, loadProject, t],
  )

  /** 上传失败 → 生成「重载列表 → 原样重传 → 刷新列表」三步修复计划（写步失败自动回滚） */
  const buildUploadRetryPlan = useCallback(
    (asset: PickedUploadAsset): AiAssistPlan =>
      buildWorkspaceUploadRetryPlan({
        planId: `workspace-upload-retry-${id}`,
        assetName: asset.name ?? t('aiWorkspace.upload'),
        labels: {
          title: t('aiWorkspace.plan.title'),
          reload: t('aiWorkspace.plan.stepReload'),
          reupload: (name) => t('aiWorkspace.plan.stepReupload', { name }),
          refresh: t('aiWorkspace.plan.stepRefresh'),
        },
        reloadFiles: loadFiles,
        reloadProject: async () => {
          await loadProject()
        },
        uploadAsset: () => uploadAsset(asset),
        deleteFile: async (fileId) => {
          await fetchApi(`/api/workspace/files/${encodeURIComponent(fileId)}`, {
            method: 'DELETE',
          })
        },
      }),
    [id, loadFiles, loadProject, t, uploadAsset],
  )

  /** 新建自有办公文件：写临时模板 → 复用 uploadAsset 走既有项目文件上传链路 */
  const onCreateOfficeFile = useCallback(
    (kind: 'mindnote' | 'board' | 'ibase') => {
      if (uploading) return
      const dir = FileSystem.cacheDirectory
      const ext = kind === 'mindnote' ? 'imind' : kind === 'board' ? 'iboard' : 'ibase'
      const baseName =
        kind === 'mindnote' ? '未命名思维笔记' : kind === 'board' ? '未命名画板' : '未命名多维表格'
      const title = `${baseName} ${files.length + 1}`
      const serialized =
        kind === 'mindnote'
          ? serializeMindNote(createMindNoteDoc(title))
          : kind === 'board'
            ? serializeBoard(createBoardDoc(title))
            : serializeBitable(createBitableDoc(title))
      if (!dir) {
        setUploadError(t('aiWorkspace.uploadFailed'))
        return
      }
      const uri = `${dir}office-new-${Date.now()}.${ext}`
      void (async () => {
        try {
          await FileSystem.writeAsStringAsync(uri, serialized, {
            encoding: FileSystem.EncodingType.UTF8,
          })
          const result = await uploadAsset({
            uri,
            name: `${title}.${ext}`,
            mimeType: 'application/json',
          })
          if (result.ok && result.fileId) {
            ;(
              navigation as unknown as {
                navigate: (name: string, params: Record<string, unknown>) => void
              }
            ).navigate('OfficeFilePreview', { fileId: result.fileId, name: `${title}.${ext}` })
          }
        } catch {
          setUploadError(t('aiWorkspace.uploadFailed'))
        } finally {
          try {
            await FileSystem.deleteAsync(uri, { idempotent: true })
          } catch {
            // 临时模板清理失败不影响创建
          }
        }
      })()
    },
    [files.length, navigation, t, uploadAsset, uploading],
  )

  /** 选文件 → multipart POST 直接落到本项目（不经通用 /files/upload/form） */
  const onUpload = useCallback(() => {
    if (uploading) return
    // 新一次手动上传即收起上一轮修复计划（成功回执也不该跨次残留）
    setUploadRetryPlan(null)
    void (async () => {
      try {
        const picked = await DocumentPicker.getDocumentAsync({
          copyToCacheDirectory: true,
          multiple: false,
        })
        if (picked.canceled || picked.assets.length === 0) return
        const asset = picked.assets[0]
        if (!asset) return
        const target: PickedUploadAsset = {
          uri: asset.uri,
          name: asset.name ?? undefined,
          mimeType: asset.mimeType ?? undefined,
        }
        const result = await uploadAsset(target)
        if (!result.ok) setUploadRetryPlan(buildUploadRetryPlan(target))
      } catch {
        setUploadError(t('aiWorkspace.uploadFailed'))
      }
    })()
  }, [buildUploadRetryPlan, t, uploadAsset, uploading])

  const doRemove = useCallback(
    (file: AiWorkspaceFile) => {
      setRemovingFileId(file.id)
      setDeleteError('')
      void (async () => {
        try {
          const res = await fetchApi(`/api/workspace/files/${encodeURIComponent(file.id)}`, {
            method: 'DELETE',
          })
          if (!res.success) {
            setDeleteError(apiFailureToText(res, t('aiWorkspace.removeFailed')))
            return
          }
          await Promise.all([loadFiles(), loadProject()])
        } catch {
          setDeleteError(t('aiWorkspace.removeFailed'))
        } finally {
          setRemovingFileId(null)
        }
      })()
    },
    [loadFiles, loadProject, t],
  )

  /** 删除不可逆（软删进回收站但仍从项目里消失）⇒ 与 WorkspaceScreen 删除项目同口径二次确认 */
  const onRemove = useCallback(
    (file: AiWorkspaceFile) => {
      appAlert(t('aiWorkspace.removeFile'), t('aiWorkspace.removeConfirm', { name: file.name }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: () => doRemove(file),
        },
      ])
    },
    [doRemove, t],
  )

  /** 转 Markdown：后端要求发 `{}` + JSON CT（空 body 会被 Fastify 判 400/415，见 web helpers.ts:94-99） */
  const onConvert = useCallback(
    (file: AiWorkspaceFile) => {
      if (convertingFileId) return
      setConvertingFileId(file.id)
      setConvertError('')
      setConvertResult(null)
      void (async () => {
        try {
          const res = await fetchApi<ConvertPayload>(
            `/api/files/${encodeURIComponent(file.id)}/convert-markdown`,
            { method: 'POST', body: JSON.stringify({}), timeoutMs: 120_000 },
          )
          if (!res.success) {
            // web 的格式是「转换失败: <后端具体原因>」；后端没给原因时才只留前缀，不重复两遍同一句
            const prefix = t('workspace.convertMarkdownFailed')
            const reason = apiFailureToText(res, prefix)
            setConvertError(reason === prefix ? prefix : `${prefix}: ${reason}`)
            return
          }
          const markdown = res.data?.markdown
          if (typeof markdown !== 'string') {
            setConvertError(t('workspace.convertMarkdownFailed'))
            return
          }
          setConvertResult({ markdown, fileName: res.data?.fileName || file.name })
        } catch (e) {
          const prefix = t('workspace.convertMarkdownFailed')
          const message = toFriendlyOr(e, '')
          setConvertError(message ? `${prefix}: ${message}` : prefix)
        } finally {
          setConvertingFileId(null)
        }
      })()
    },
    [convertingFileId, t],
  )

  /**
   * 旧版 Office / OpenDocument 档 → 可编辑 OOXML 副本：
   * 回读原始字节 → multipart 交 `POST /api/office/convert-editable` → 副本落缓存目录 → 统一分享。
   * 全程只读原文件，不覆盖、不改动原档；输入扩展名与目标格式只认共享映射表 document-capabilities。
   */
  const onConvertEditableCopy = useCallback(
    (file: AiWorkspaceFile) => {
      if (editableCopyFileId || convertingFileId || removingFileId) return
      const sourceExt = fileExtOf(file.name)
      const targetExt = EDITABLE_COPY_TARGET_EXTS.get(sourceExt)
      if (!targetExt) return
      setEditableCopyFileId(file.id)
      setEditableCopyError('')
      void (async () => {
        let sourceFile: File | null = null
        try {
          const sourceResp = await fetchWorkspaceFileBytes(file.id)
          if (!sourceResp.ok) throw new Error(`fetch ${sourceResp.status}`)
          const sourceBytes = new Uint8Array(await sourceResp.arrayBuffer())
          sourceFile = new File(Paths.cache, `office-editable-src-${Date.now()}.${sourceExt}`)
          sourceFile.write(sourceBytes)

          const form = new FormData()
          form.append('file', {
            uri: sourceFile.uri,
            type: file.mimeType ?? 'application/octet-stream',
            name: file.name,
          } as never)
          const resp = await convertOfficeToEditableCopy(form)
          if (!resp.ok) throw new Error(`convert ${resp.status}`)
          const outBytes = new Uint8Array(await resp.arrayBuffer())
          const outExt = resp.headers.get('X-Editable-Target-Ext') ?? targetExt
          const stem = file.name.endsWith(`.${sourceExt}`)
            ? file.name.slice(0, file.name.length - sourceExt.length - 1)
            : file.name
          const copyName = `${stem}-可编辑副本.${outExt}`
          const copyFile = new File(Paths.cache, copyName)
          copyFile.write(outBytes)

          if (Platform.OS === 'ios') {
            const outcome = await share(
              { fileUri: copyFile.uri, title: copyName, text: copyName },
              { channel: 'system' },
            )
            if (outcome === 'shared') appAlert(t('aiWorkspace.officeEditableCopySuccess'))
          } else {
            // Android 系统分享对文件 uri 支持有限：降级告知副本已落盘路径（与生涯报告导出同口径）
            appAlert(t('aiWorkspace.officeEditableCopySuccess'), copyFile.uri)
          }
        } catch (e) {
          const message = toFriendlyOr(e, '')
          setEditableCopyError(message || t('aiWorkspace.officeEditableCopyFailed'))
        } finally {
          if (sourceFile) {
            try {
              sourceFile.delete()
            } catch {
              // 临时源文件清理失败不阻断主流程
            }
          }
          setEditableCopyFileId(null)
        }
      })()
    },
    [convertingFileId, editableCopyFileId, removingFileId, share, t],
  )

  const uploadPlanLabels = {
    run: t('aiWorkspace.plan.run'),
    running: t('aiWorkspace.plan.running'),
    stepRead: t('aiWorkspace.plan.stepRead'),
    stepWrite: t('aiWorkspace.plan.stepWrite'),
    done: t('aiWorkspace.plan.done'),
    rolledBack: t('aiWorkspace.plan.rolledBack'),
    rollbackFailed: t('aiWorkspace.plan.rollbackFailed'),
    confirmTitle: t('aiWorkspace.plan.confirmTitle'),
    confirmDesc: t('aiWorkspace.plan.confirmDesc', {
      count: uploadRetryPlan?.steps.filter((step) => step.kind === 'write').length ?? 0,
    }),
    confirmOk: t('common.confirm'),
    cancel: t('common.cancel'),
  }

  return (
    <SharedAiWorkspaceProjectScreen
      t={t}
      project={project}
      members={members}
      tasks={tasks}
      files={files}
      loading={loading}
      error={error}
      filesLoading={filesLoading}
      filesError={filesError}
      uploading={uploading}
      uploadError={uploadError}
      uploadExtra={
        uploadRetryPlan ? (
          <AiPlanCard
            plan={uploadRetryPlan}
            labels={uploadPlanLabels}
            colorScheme={resolvedTheme}
          />
        ) : null
      }
      deleteError={deleteError}
      removingFileId={removingFileId}
      convertingFileId={convertingFileId}
      convertError={convertError}
      convertResult={convertResult}
      editableCopyFileId={editableCopyFileId}
      editableCopyError={editableCopyError}
      onConvertEditableCopy={onConvertEditableCopy}
      onBack={() => navigation.goBack()}
      onRetry={() => void loadProject()}
      onRetryFiles={() => void loadFiles()}
      onUpload={onUpload}
      onCreateOfficeFile={onCreateOfficeFile}
      onRemove={onRemove}
      onConvert={onConvert}
      onPreviewOfficeFile={(file) =>
        (
          navigation as unknown as {
            navigate: (name: string, params: Record<string, unknown>) => void
          }
        ).navigate('OfficeFilePreview', { fileId: String(file.id), name: file.name })
      }
      onCloseConvertResult={() => setConvertResult(null)}
      colorScheme={resolvedTheme}
    />
  )
}
